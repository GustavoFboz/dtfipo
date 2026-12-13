#!/bin/bash
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
unit=dentalflow-qa.service
base=/srv/dentalflow
units=/etc/systemd/system
tag=qa-f932c654
nodever=24.24.0
archive="node-v$nodever-linux-x64"
sha=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
binary=33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f
manifest=3e7a82ae341d0dea1f59da427f9fe6ff91d0829e0dcca0f743b5bce4cf5ddeb3
fail(){ printf 'INTERROMPIDO. %s\n' "$1" >&2; exit 1; }
verify(){ printf '%s  %s\n' "$1" "$2" | sha256sum --check --quiet -; }
[[ $EUID == 0 ]] || fail 'Use o acesso administrativo da VPS nova.'
source /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 && $(uname -m) == x86_64 ]] || fail 'Este pacote requer Ubuntu 24.04 LTS x86-64. Nao reinstale uma VPS em uso.'
[[ -d /run/systemd/system && -d "$units" ]] || fail 'systemd ausente.'
[[ $# == 1 && $1 =~ ^dfqa-f932c654-[0-9]+[.]tgz$ && -f $1 && ! -L $1 ]] || fail 'Pacote de transferencia inesperado.'
payload="$PWD/$1"
for tool in curl sha256sum xz ss tar flock systemctl systemd-analyze mktemp cmp; do command -v "$tool" >/dev/null || fail "Falta $tool no servidor."; done
exec 9>/run/lock/dentalflow-qa.lock
flock -n 9 || fail 'Ja existe uma instalacao em curso.'
work=$(mktemp -d /srv/.dfqa-XXXXXXXX)
promoted=0
unit_new=0
accepted=0
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $accepted == 0 && $promoted == 1 ]]; then
   if [[ $unit_new == 1 ]]; then
     systemctl disable --now "$unit" >/dev/null 2>&1 || true
     if cmp -s "$work/$unit" "$units/$unit"; then rm -f -- "$units/$unit"; fi
     systemctl daemon-reload || true
   fi
   if [[ -f "$base/.first-stage-f932c654" ]]; then
     mv -T -- "$base" "$work/rejected" && echo 'Instalacao nova revertida.' >&2
   fi
 fi
 rm -f -- "$payload"
 rm -rf -- "$work"
 exit "$rc"
}
trap cleanup EXIT
tar -xzf "$payload" -C "$work" --no-same-owner --no-same-permissions
verify "$manifest" "$work/app/SHA256SUMS"
(cd "$work/app" && sha256sum --quiet -c SHA256SUMS)
check_http(){
 local code
 for _ in {1..24}; do
   if curl --noproxy '*' --max-time 3 -fsS -o "$work/auth.html" http://127.0.0.1:3080/auth 2>/dev/null && grep -iq DentalFlow "$work/auth.html"; then
     [[ "$(ss -H -ltn 'sport = :3080' | awk '{print $4}')" == '127.0.0.1:3080' ]] || return 1
     for path in restore.sql restore/migrations.json public-config.json; do
       code=$(curl --noproxy '*' --max-time 3 -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:3080/$path") || return 1
       [[ "$code" == 404 ]] || return 1
     done
     systemctl is-active --quiet "$unit" || return 1
     return 0
   fi
   sleep 1
 done
 return 1
}
if [[ -e $base || -L $base || -e $units/$unit || -L $units/$unit ]] || systemctl cat "$unit" >/dev/null 2>&1; then
 [[ -f "$base/.first-stage-f932c654" && ! -L "$base" && -f "$units/$unit" ]] || fail 'Instalacao existente preservada. Confira a VPS de destino.'
 cmp -s "$work/$unit" "$units/$unit" || fail 'Servico existente diferente. Nada substituido.'
 [[ "$(readlink -f "$base/current")" == "$base/releases/$tag" && ! -e "$base/current/staging.env" ]] || fail 'Versao ou configuracao diferente. Nada substituido.'
 verify "$manifest" "$base/current/SHA256SUMS"
 (cd "$base/current" && sha256sum --quiet -c SHA256SUMS)
 verify "$binary" "$base/node-$nodever/bin/node"
 systemctl is-active --quiet "$unit" || fail 'Instalacao preservada e parada. Verifique antes de reiniciar.'
 echo 'A versao verificada ja esta instalada.'
else
 [[ -z "$(ss -H -ltn 'sport = :3080')" ]] || fail 'Porta local em uso. Nenhum processo interrompido.'
 if id dentalflowqa >/dev/null 2>&1; then fail 'O usuario reservado ja existe. Nada alterado.'; fi
 echo 'Preparando Node.js verificado e o DentalFlow privado...'
 curl --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 180 "https://nodejs.org/dist/v$nodever/$archive.tar.xz" -o "$work/node.tar.xz"
 verify "$sha" "$work/node.tar.xz"
 candidate=$work/candidate
 mkdir -p "$candidate/node-$nodever" "$candidate/releases"
 tar -xJf "$work/node.tar.xz" --no-same-owner --no-same-permissions -C "$candidate/node-$nodever" --strip-components=1 "$archive/bin/node" "$archive/LICENSE"
 verify "$binary" "$candidate/node-$nodever/bin/node"
 mv -- "$work/app" "$candidate/releases/$tag"
 ln -s "releases/$tag" "$candidate/current"
 touch "$candidate/.first-stage-f932c654"
 find "$candidate" -type d -exec chmod 0755 {} +
 find "$candidate" -type f -exec chmod 0644 {} +
 chmod 0755 "$candidate/node-$nodever/bin/node"
 [[ "$("$candidate/node-$nodever/bin/node" -v)" == "v$nodever" ]] || fail 'O Node nao iniciou.'
 [[ ! -e $base && ! -L $base && ! -e $units/$unit && ! -L $units/$unit ]] || fail 'Outro instalador em curso.'
 mv -T --no-clobber "$candidate" "$base"
 [[ ! -d "$candidate" ]] || fail 'Destino ocupado.'
 promoted=1
 systemd-analyze verify "$work/$unit"
 (set -C; cat "$work/$unit" >"$units/$unit")
 unit_new=1
 chmod 0644 "$units/$unit"
 systemctl daemon-reload
 systemctl start "$unit"
fi
check_http || fail 'O servidor nao passou na verificacao privada.'
if [[ $unit_new == 1 ]]; then systemctl enable "$unit"; fi
accepted=1
echo 'DENTALFLOW_QA_OK f932c654 | Node 24.24.0 | HTTP 200 | 3 rotas privadas 404 | somente 127.0.0.1'
