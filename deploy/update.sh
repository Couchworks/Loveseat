#!/usr/bin/env bash
# Updates this host to the latest main. A restart fails Runs in progress, so it stops for them unless given --force.
set -euo pipefail

force=${1:-}

refuse_while_running() {
  local runs
  runs=$(docker ps --filter name=^loveseat-run- --format '{{.Names}}')
  if [ -n "$runs" ] && [ "$force" != --force ]; then
    printf 'Runs in progress:\n%s\nTry again when they finish, or pass --force to fail them.\n' "$runs" >&2
    exit 1
  fi
}

# In a function, so bash has read the whole script before git pull replaces it.
main() {
  cd "$(dirname "${BASH_SOURCE[0]}")/.."
  refuse_while_running

  git pull --ff-only
  docker build -t loveseat-worker-claude --target claude worker
  docker build -t loveseat-worker-codex --target codex worker
  cd deploy
  docker compose build

  refuse_while_running
  docker compose up -d --wait
  docker image prune -f
  docker builder prune -af --filter until=168h
  echo "Loveseat now runs $(git log -1 --format='%h %s')"
}

main
exit
