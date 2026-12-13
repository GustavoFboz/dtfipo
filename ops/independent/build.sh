#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export VITE_DF_INDEPENDENT=true
export SUPABASE_PROJECT_ID=mylgxndzyojzvbitotal VITE_SUPABASE_PROJECT_ID=mylgxndzyojzvbitotal
export SUPABASE_URL="https://$SUPABASE_PROJECT_ID.supabase.co" VITE_SUPABASE_URL="https://$SUPABASE_PROJECT_ID.supabase.co"
[[ "${VITE_SUPABASE_PUBLISHABLE_KEY:-}" == sb_publishable_* ]] || { echo 'Falta a chave publicável do projeto de homologação.' >&2; exit 1; }
export SUPABASE_PUBLISHABLE_KEY="$VITE_SUPABASE_PUBLISHABLE_KEY"
unset SUPABASE_SERVICE_ROLE_KEY ASAAS_API_KEY ASAAS_WEBHOOK_TOKEN BILLING_WORKER_TOKEN BILLING_REPLAY_TOKEN
export ASAAS_ENVIRONMENT=sandbox ASAAS_PRODUCTION_ENABLED=false
# Build from an allowlist so Nitro cannot re-copy the old public/restore
# directory or load an inherited .env. The repository is never modified.
root="$PWD"
work="$(mktemp -d "$root/.df-build-XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
cp -R src scripts mobile vite*.ts package.json tsconfig.json "$work/"
mkdir -p "$work/public" "$work/.df-public" "$work/src-tauri/resources"
cp public/{favicon.ico,icon-512.png,manifest.webmanifest} "$work/public/"
cp "$work"/public/* "$work/.df-public/"
ln -s "$root/node_modules" "$work/node_modules"
cd "$work"
case "${1:-web}" in
 web) unset VITE_DF_PUBLIC_ORIGIN; node_modules/.bin/vite build --config vite.independent.config.ts
      test -f .output/server/index.mjs
      test ! -e .output/public/restore.sql && test ! -d .output/public/restore ;;
 desktop|mobile)
   node --input-type=module -e 'import {validateDeploymentOrigin} from "./src/lib/deployment-origin.ts";validateDeploymentOrigin(process.env.VITE_DF_PUBLIC_ORIGIN)'
   node scripts/prepare-notification-sound.mjs
   node_modules/.bin/vite build --config "vite.$1.config.ts" ;;
 *) exit 2 ;;
esac

if [[ "${1:-web}" == web ]]; then
  target=.output
  entry=.output/public
else
  target=dist
  entry=dist/client
fi
test ! -e "$entry/restore.sql" && test ! -d "$entry/restore" || exit 3
if grep -RqsE 'dtfipo\.lovable\.app|sb_secret_[a-zA-Z0-9_-]{16,}|[$]aact_(prod|hmlg)_[[:alnum:]]{10,}' "$entry"; then
  echo "O pacote contém um destino antigo ou uma chave de servidor." >&2; exit 4
fi
grep -Rqs 'mylgxndzyojzvbitotal.supabase.co' "$entry" || exit 5
out="$root/.df-artifacts/${1:-web}"
mkdir -p "$out"
[[ -z "$(ls -A "$out")" ]] || { echo "Use uma saída nova e vazia em $out" >&2; exit 6; }
cp -a "$target/." "$out/"
