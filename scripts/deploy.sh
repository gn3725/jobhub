#!/usr/bin/env bash
# Deploy the latest code to this server with one command:   bash scripts/deploy.sh
# - Saves any edits made by hand on the server (to ~/jobhub-local-<time>.diff) and sets them aside, so the pull works.
# - Builds into a separate folder while the live site keeps running. If the build fails, the live site is untouched.
# - Swaps the new build in and restarts the site (a few seconds).
# It never touches the database: tables and indexes are kept up to date by the weekly crawl.
set -euo pipefail
# Everything runs inside main, so bash reads the whole script before git pull can change this file.
main() {
cd "$(dirname "$0")/.."
ts=$(date +%Y%m%d-%H%M%S)

if ! git diff --quiet || ! git diff --cached --quiet; then
  git diff HEAD > ~/jobhub-local-"$ts".diff
  git stash push -m "server edits before deploy $ts" >/dev/null
  echo "Hand edits on the server were set aside (copy in ~/jobhub-local-$ts.diff)."
fi
git pull --ff-only
npm ci --no-audit --no-fund

# The build reads the same settings as the site.
set -a; [ -f .env ] && . ./.env; set +a

rm -rf .next-new
if ! NEXT_DIST_DIR=.next-new npm run build; then
  rm -rf .next-new
  echo "Build failed: the live site was not changed." >&2
  exit 1
fi
rm -rf .next-old
[ -d .next ] && mv .next .next-old
mv .next-new .next
pm2 restart jobhub --update-env
rm -rf .next-old
echo "Deployed $(git log -1 --format='%h %s')"
df -h . | tail -1
}
main "$@"
