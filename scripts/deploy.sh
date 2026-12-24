#!/usr/bin/env bash
# Deploy the latest code to this server with one command:   bash scripts/deploy.sh
# GitHub runs this by itself after every merge to main (.github/workflows/deploy.yml).
# - Saves any edits made by hand on the server (to ~/jobhub-local-<time>.diff) and sets them aside, so the pull works.
# - Builds into a separate folder while the live site keeps running. If the build fails, the live site is untouched.
# - Starts the new version privately on this server and opens the main pages. If they don't load (for example because
#   the database is too slow), it stops there and the live site is untouched. This matters because a restart empties
#   the pages the live site keeps in memory, so they must be made again from the database.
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

# True once the new build, running privately on a spare port, shows every main page. Gives up after about 6 minutes.
trial_ok() {
  local port="${DEPLOY_TRIAL_PORT:-3987}" log=.next-new/trial.log pid ok=1 page code end=$((SECONDS + ${DEPLOY_TRIAL_SECONDS:-360}))
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then echo "Port $port is in use, so the new version can't be tried." >&2; return 1; fi
  NEXT_DIST_DIR=.next-new NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$port" > "$log" 2>&1 9>&- &
  pid=$!
  sleep 3
  for page in / /jobs /skills /remote-jobs; do
    while :; do
      if ! kill -0 "$pid" 2>/dev/null; then echo "The new version stopped while starting." >&2; ok=0; break 2; fi
      code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "http://127.0.0.1:$port$page" || true)
      if [ "$code" = 200 ]; then echo "Trial: $page loads"; break; fi
      if [ "$SECONDS" -ge "$end" ]; then echo "Trial: $page still fails (last answer: $code)." >&2; ok=0; break 2; fi
      sleep 5
    done
  done
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  if [ "$ok" = 0 ]; then tail -n 15 "$log" >&2; return 1; fi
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
if ! trial_ok; then
  rm -rf .next-new
  echo "The new version could not show the main pages: the live site was not changed." >&2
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
