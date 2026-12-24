#!/usr/bin/env bash
# Deploy the latest code to this server with one command:   bash scripts/deploy.sh
# GitHub runs this by itself after every merge to main (.github/workflows/deploy.yml).
# - Saves any edits made by hand on the server (to ~/jobhub-local-<time>.diff) and sets them aside, so the pull works.
# - Builds into a separate folder while the live site keeps running. If the build fails, the live site is untouched.
# - Swaps the new build in and restarts the site (a few seconds).
# - Checks that the site answers. If it doesn't within 90 seconds, the previous build is put back.
# It never touches the database: tables and indexes are kept up to date by the weekly crawl.
set -euo pipefail
# Everything runs inside main, so bash reads the whole script before git pull can change this file.

# True once the public site answers. robots.txt needs no database, so a slow database doesn't count as a bad deploy.
site_answers() {
  local url="${DEPLOY_CHECK_URL:-https://www.urjobhub.com/robots.txt}" i
  for i in $(seq 1 18); do
    sleep 5
    if curl -fsS -o /dev/null --max-time 10 "$url" 2>/dev/null; then return 0; fi
  done
  return 1
}

main() {
cd "$(dirname "$0")/.."
ts=$(date +%Y%m%d-%H%M%S)

# One deploy at a time: a deploy by hand and one from GitHub must not mix.
exec 9>.git/deploy.lock
if ! flock -n 9; then echo "Another deploy is running. Try again when it is done." >&2; exit 1; fi

if ! git diff --quiet || ! git diff --cached --quiet; then
  git diff HEAD > ~/jobhub-local-"$ts".diff
  git stash push -m "server edits before deploy $ts" >/dev/null
  echo "Hand edits on the server were set aside (copy in ~/jobhub-local-$ts.diff)."
fi
# From GitHub, DEPLOY_COMMIT is the tested commit, already fetched. By hand, take the latest.
if [ -n "${DEPLOY_COMMIT:-}" ]; then git merge --ff-only "$DEPLOY_COMMIT"; else git pull --ff-only; fi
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
pm2 restart jobhub --update-env 9>&-
if ! site_answers; then
  if [ -d .next-old ]; then
    rm -rf .next-failed; mv .next .next-failed; mv .next-old .next
    pm2 restart jobhub --update-env 9>&-
    rm -rf .next-failed
    echo "The new version did not answer, so the previous build was put back." >&2
  else
    echo "The new version did not answer, and there was no previous build to put back." >&2
  fi
  exit 1
fi
rm -rf .next-old
echo "Deployed $(git log -1 --format='%h %s')"
df -h . | tail -1
}
main "$@"
