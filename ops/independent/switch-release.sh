#!/usr/bin/env bash
# Uso local no servidor após provisionamento. A aplicação só ouve o loopback.
set -euo pipefail
base=/srv/dentalflow
version="${1:-}"
[[ "$version" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]] || exit 2
cd "$base"
exec 9> .deploy.lock
flock -n 9 || exit 3
candidate="$(realpath -e "releases/$version")"
[[ "$candidate" == "$base/releases/$version" ]] || exit 4
[[ -f "$candidate/start.mjs" && -f "$candidate/server/index.mjs" && -f "$candidate/public-config.json" ]] || exit 5
[[ ! -e "$candidate/public/restore.sql" && ! -e "$candidate/public/restore" && ! -e "$candidate/staging.env" ]] || exit 6
(cd "$candidate" && sha256sum -c --quiet SHA256SUMS)
previous=""
if [[ -L current ]]; then
 previous="$(realpath -e current)"
 [[ "$previous" == "$base"/releases/* ]] || exit 7
elif [[ -e current ]]; then
 exit 8
fi
switch_link() {
 ln -s -- "$1" ".next-$$"
 mv -Tf -- ".next-$$" current
}
probe_release() {
 systemctl restart dentalflow-qa.service 9>&- || return 1
 for i in {1..20}; do
   if curl --noproxy '*' --max-time 3 -fsS http://127.0.0.1:3080/auth 2>/dev/null | grep -i DentalFlow >/dev/null &&
      [[ "$(curl --noproxy '*' --max-time 3 -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:3080/restore.sql)" == 404 ]]; then
     return 0
   fi
   sleep 1
 done
 return 1
}
switch_link "$candidate"
if probe_release; then
 echo 'Versão local disponível. Rede e serviços externos ainda exigem validação.'
 exit 0
fi
systemctl stop dentalflow-qa.service 9>&- || true
if [[ -n "$previous" ]]; then
 switch_link "$previous"
 probe_release || { echo 'Falha ao restabelecer a versão anterior.' >&2; exit 9; }
 echo 'Versão anterior restabelecida.' >&2
else
 echo 'Primeira instalação reprovada. Serviço parado.' >&2
fi
exit 1
