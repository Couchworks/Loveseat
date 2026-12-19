#!/bin/sh
# With arguments, run them instead of a Run: `claude --version`, `codex login --device-auth`.
[ $# -gt 0 ] && exec "$@"

set -eu
umask 077

if [ -n "${GH_TOKEN:-}" ]; then
  mkdir -p /tmp/sofa
  printf '%s' "$GH_TOKEN" > /tmp/sofa/github-token
  git config --global credential.https://github.com.helper \
    '!f() { test "$1" = get && echo username=x-access-token && echo "password=$(cat /tmp/sofa/github-token)"; }; f'
fi
git config --global user.name "Sofa Lite Run ${SOFA_RUN_ID:-}"
git config --global user.email "run-${SOFA_RUN_ID:-0}@runs.sofa-lite.invalid"

clone="/work/${SOFA_REPO#*/}"
git clone --quiet "https://github.com/$SOFA_REPO.git" "$clone" >&2 || { echo "Could not clone $SOFA_REPO." >&2; exit 3; }
cd "$clone"
if [ -n "${SOFA_BRANCH:-}" ]; then
  if git rev-parse --quiet --verify "refs/remotes/origin/$SOFA_BRANCH" >/dev/null; then
    git checkout --quiet -B "$SOFA_BRANCH" "origin/$SOFA_BRANCH" >&2
  else
    git checkout --quiet -b "$SOFA_BRANCH" >&2
  fi
fi

# A Showcase Run gets a browser: the Playwright MCP, with SOFA_BROWSER_HOST_RULES mapping local Preview hosts.
if [ "${SOFA_BROWSER:-}" = 1 ]; then
  mkdir -p /tmp/sofa
  args=''
  [ -n "${SOFA_BROWSER_HOST_RULES:-}" ] && args="\"--host-resolver-rules=$SOFA_BROWSER_HOST_RULES\""
  printf '{"browser":{"launchOptions":{"args":[%s]}}}' "$args" > /tmp/sofa/playwright.json
fi

exec "sofa-run-${SOFA_VENDOR:-claude}"
