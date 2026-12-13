#!/usr/bin/env bash
# Build from the approved, private Node QA archive supplied as argument 1.
# Output goes outside this repository. Never upload the archive to Git.
set -euo pipefail
umask 077
src="$(cd "$(dirname "$0")" && pwd)"
zipfile=$(realpath -e "$1")
out=$(realpath -e "$2")
top=$(cd "$src/../../.." && pwd)
[[ -d "$out" && "$out/" != "$top/"* ]] || exit 2
file=DentalFlow-Hostinger-QA-01.zip
[[ ! -e "$out/$file" && ! -L "$out/$file" ]] || exit 3
printf '%s  %s\n' 7d7876536432f28590657ad0662bdde80096261c47a57e77c577f2368837b94f "$zipfile" | sha256sum -c --quiet -
bash -n "$src/install.sh"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bundle" "$work/kit"
cd "$work"
python3 -m zipfile -e "$zipfile" .
mv DentalFlow-QA bundle/app
(cd bundle/app && sha256sum -c --quiet SHA256SUMS)
cp "$src/install.sh" "$src/dentalflow-qa.service" bundle/
find bundle -type d -exec chmod 0700 {} +
find bundle -type f -exec chmod 0600 {} +
tar czf kit/dentalflow.tgz --mtime=2026-12-13T00:00:00Z --sort=name --owner=0 --group=0 --numeric-owner -C bundle install.sh dentalflow-qa.service app
sha256sum kit/dentalflow.tgz | cut -d' ' -f1 >hash
python3 "$src/build_client.py" "$work"
python3 - "$src/guide.txt" "$out/$file" <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys
kit=Path('kit')
(kit/'LEIA-PRIMEIRO.txt').write_bytes(Path(sys.argv[1]).read_text().replace('\n','\r\n').encode('utf-8-sig'))
with ZipFile(sys.argv[2],'x') as z:
    for p in sorted(kit.iterdir()):
        name=ZipInfo('DentalFlow-Hostinger/'+p.name,(2026,12,13,0,0,0))
        name.external_attr=0o100600<<16
        z.writestr(name,p.read_bytes(),compress_type=ZIP_DEFLATED)
with ZipFile(sys.argv[2]) as z:
    assert len(z.namelist())==4 and z.testzip() is None
PY
sha256sum "$out/$file"
