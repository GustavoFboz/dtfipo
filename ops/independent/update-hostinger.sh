#!/usr/bin/env bash
# Hostinger only: build a pinned source revision without privileged build credentials.
set -euo pipefail
umask 077
export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
base=/srv/dentalflow
svc=dentalflow-qa.service
sha="${1:-}"
[[ "$sha" =~ ^[a-f0-9]{40}$ ]] && [[ $EUID == 0 ]] || { echo 'Use root e um commit exato.'; exit 2; }
for cmd in git curl runuser flock sha256sum stat find readlink systemctl; do command -v "$cmd" >/dev/null || { echo "Dependencia ausente: $cmd"; exit 2; }; done
test -d "$base" && test -d "$base/current" || { echo 'Instalacao nao localizada.'; exit 2; }
mkdir -p "$base/releases"
exec 9>"$base/.deploy.lock"
flock -n 9 || { echo 'Outra atualizacao em andamento.'; exit 2; }
old="$(realpath -e "$base/current")"
[[ "$old" == "$base/current" || "$old" == "$base"/releases/* ]] || { echo 'Layout desconhecido; nada alterado.'; exit 2; }
test -f "$old/start.mjs" && test -f "$old/public-config.json" && test ! -e "$old/staging.env" || { echo 'Configuracao antiga exige verificacao; nada alterado.'; exit 2; }
systemctl is-active --quiet "$svc" || { echo 'Servico anterior nao esta ativo.'; exit 2; }
probe() {
  local ok blocked
  ok=$(curl --noproxy '*' --max-time 4 -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:3080/auth 2>/dev/null) || return 1
  blocked=$(curl --noproxy '*' --max-time 4 -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:3080/restore.sql 2>/dev/null) || return 1
  [[ "$ok" == 200 && "$blocked" == 404 ]] && systemctl is-active --quiet "$svc"
}
probe || { echo 'Preflight HTTP reprovado; nada alterado.'; exit 2; }
pid=$(systemctl show -p MainPID --value "$svc")
node_bin=$(readlink -f "/proc/$pid/exe")
test -x "$node_bin" && [[ "$(basename "$node_bin")" == node ]] || { echo 'Node ativo nao identificado.'; exit 2; }
export PATH="$(dirname "$node_bin"):$PATH"
key=$("$node_bin" -e 'const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(c.url!=="https://mylgxndzyojzvbitotal.supabase.co"||!/^sb_publishable_[\w-]{20,}$/.test(c.key))process.exit(2);process.stdout.write(c.key)' "$old/public-config.json")
grep -zq '^SUPABASE_SERVICE_ROLE_KEY=sb_secret_' "/proc/$pid/environ" || { echo 'Chave privada nao carregada no servico anterior.'; exit 2; }
avail=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
disk=$(df -Pk "$base" | awk 'NR==2 {print $4}')
[[ "$avail" -ge 3000000 && "$disk" -ge 5000000 ]] || { echo 'Recursos livres insuficientes para compilar com seguranca.'; exit 2; }
work=$(mktemp -d "$base/.build-XXXXXXXX")
candidate=""
swapped=0
legacy=""
cleanup() {
  local rc=$?
  trap - EXIT
  set +e
  if [[ $swapped == 1 ]]; then
    echo 'Verificacao reprovada: restaurando versao anterior.'
    systemctl stop "$svc" 9>&-
    if [[ -L "$base/current" ]]; then rm -- "$base/current"; fi
    if [[ -n "$legacy" && -d "$legacy" ]]; then mv -- "$legacy" "$base/current"; else ln -s -- "$old" "$base/current"; fi
    systemctl restart "$svc" 9>&-
    local i
    for i in {1..20}; do if probe; then echo 'DENTALFLOW_VERSAO_ANTERIOR_RESTAURADA'; break; fi; sleep 1; done
    probe || echo 'ATENCAO: verifique o servico anterior no terminal.'
  fi
  rm -rf -- "$work"
  if [[ $rc != 0 ]]; then echo "Atualizacao nao concluida (codigo $rc)."; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
mkdir "$work/home" "$work/src"
chown -R nobody:nogroup "$work"
chmod 700 "$work"
echo 'Etapa 1/3: baixando e compilando revisao exclusiva, sem interromper o servico.'
runuser -u nobody -- env -i PATH="$PATH" HOME="$work/home" CI=true VITE_SUPABASE_PUBLISHABLE_KEY="$key" NODE_OPTIONS=--max-old-space-size=3072 nice -n 10 bash -c '
  set -eEuo pipefail
  trap "echo FALHA_PREPARACAO_LINHA:\$LINENO >&2" ERR
  cd "$1"
  git clone --depth 1 --filter=blob:none --no-checkout --single-branch --branch hostinger/independent https://github.com/GustavoFboz/dtfipo.git .
  [[ "$(git rev-parse HEAD)" == "$2" ]] || { echo "A branch mudou; interrompido antes da compilacao."; exit 2; }
  git sparse-checkout set --no-cone "/src/" "/scripts/" "/mobile/" "/public/favicon.ico" "/public/icon-512.png" "/public/manifest.webmanifest" "/ops/independent/" "/vite*.ts" "/package.json" "/bun.lock" "/tsconfig.json"
  git checkout --detach "$2"
  echo "Preparando Bun 1.3.14 no ambiente temporario de compilacao."
  mkdir -p "$HOME/bin"
  node ops/independent/bootstrap-bun.mjs "$HOME/bin"
  export PATH="$HOME/bin:$PATH"
  bun --version
  echo "Instalando dependencias do lockfile..."
  bun install --frozen-lockfile || { echo "FALHA_DEPENDENCIAS"; exit 11; }
  echo "Validando formularios e rotas de recuperacao de senha..."
  node node_modules/vitest/vitest.mjs run --config vite.auth-recovery.test.config.ts src/routes/-auth.password.test.tsx src/lib/billing/asaas-webhook.server.test.ts || { echo "FALHA_TESTES_AUTH"; exit 15; }
  echo "Compilando aplicacao web..."
  bash ops/independent/build.sh web || { echo "FALHA_COMPILACAO"; exit 12; }
  grep -Rqs "case_implant_edit_allowed" .df-artifacts/web/public || { echo "FALHA_VALIDACAO_PERMISSOES"; exit 13; }
  grep -Rqs "responsible_ids" .df-artifacts/web/public || { echo "FALHA_VALIDACAO_FLUXO"; exit 14; }
' _ "$work/src" "$sha" 9>&-
unset key
echo 'Etapa 2/3: validando pacote e preservando a versao atual.'
name="hostinger-${sha:0:12}-$(date +%Y%m%d%H%M%S)"
candidate="$base/releases/$name"
mkdir -m 755 "$candidate"
cp -a "$work/src/.df-artifacts/web/." "$candidate/"
install -m 644 "$old/start.mjs" "$old/public-config.json" "$candidate/"
test -f "$candidate/server/index.mjs" && test ! -e "$candidate/staging.env" && test ! -e "$candidate/public/restore.sql" && test ! -d "$candidate/public/restore"
while IFS= read -r -d '' link; do resolved=$(realpath -e "$link"); [[ "$resolved" == "$candidate"/* ]] || { echo 'Link externo no pacote.'; exit 2; }; done < <(find "$candidate" -type l -print0)
if find "$candidate" ! -type f ! -type d ! -type l -print -quit | grep -q .; then echo 'Tipo de arquivo inesperado.'; exit 2; fi
chown -hR root:root "$candidate"
chmod -R a+rX,go-w "$candidate"
(cd "$candidate" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS && sha256sum -c --quiet SHA256SUMS)
echo 'Etapa 3/3: troca controlada de versao, com reversao automatica.'
# The original may be a directory in early installations.
if [[ ! -L "$base/current" ]]; then
  legacy="$base/releases/previous-$(date +%Y%m%d%H%M%S)-$$"
  systemctl stop "$svc" 9>&-
  mv -- "$base/current" "$legacy"
  swapped=1
  ln -s -- "$candidate" "$base/current"
else
  ln -s -- "$candidate" "$base/.next-$$"
  mv -Tf -- "$base/.next-$$" "$base/current"
  swapped=1
fi
systemctl restart "$svc" 9>&-
for i in {1..25}; do
  if probe; then
    pid=$(systemctl show -p MainPID --value "$svc")
    if grep -zq '^SUPABASE_SERVICE_ROLE_KEY=sb_secret_' "/proc/$pid/environ"; then
      swapped=0
      echo "DENTALFLOW_UPDATE_OK $sha"
      exit 0
    fi
  fi
  sleep 1
done
exit 1
