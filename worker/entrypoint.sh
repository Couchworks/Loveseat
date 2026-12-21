#!/bin/sh
# With arguments, run them instead of a Run: `claude --version`, `codex login --device-auth`.
[ $# -gt 0 ] && exec "$@"

set -eu
umask 077

if [ -n "${GH_TOKEN:-}" ]; then
  mkdir -p /tmp/loveseat
  printf '%s' "$GH_TOKEN" > /tmp/loveseat/github-token
  git config --global credential.https://github.com.helper \
    '!f() { test "$1" = get && echo username=x-access-token && echo "password=$(cat /tmp/loveseat/github-token)"; }; f'
fi
git config --global user.name "Loveseat Run ${LOVESEAT_RUN_ID:-}"
git config --global user.email "run-${LOVESEAT_RUN_ID:-0}@runs.loveseat.invalid"

clone="/work/${LOVESEAT_REPO#*/}"
git clone --quiet "https://github.com/$LOVESEAT_REPO.git" "$clone" >&2 || { echo "Could not clone $LOVESEAT_REPO." >&2; exit 3; }
cd "$clone"
if [ -n "${LOVESEAT_BRANCH:-}" ]; then
  if git rev-parse --quiet --verify "refs/remotes/origin/$LOVESEAT_BRANCH" >/dev/null; then
    git checkout --quiet -B "$LOVESEAT_BRANCH" "origin/$LOVESEAT_BRANCH" >&2
  elif [ -n "${LOVESEAT_BASE_BRANCH:-}" ] && git rev-parse --quiet --verify "refs/remotes/origin/$LOVESEAT_BASE_BRANCH" >/dev/null; then
    git checkout --quiet -b "$LOVESEAT_BRANCH" "origin/$LOVESEAT_BASE_BRANCH" >&2
  else
    git checkout --quiet -b "$LOVESEAT_BRANCH" >&2
  fi
fi

# A Showcase Run gets a browser: the Playwright MCP, with LOVESEAT_BROWSER_HOST_RULES mapping local Preview hosts.
if [ "${LOVESEAT_BROWSER:-}" = 1 ]; then
  mkdir -p /tmp/loveseat
  args=''
  [ -n "${LOVESEAT_BROWSER_HOST_RULES:-}" ] && args="\"--host-resolver-rules=$LOVESEAT_BROWSER_HOST_RULES\""
  init=''
  if [ -n "${LOVESEAT_PREVIEW_ACCESS:-}" ]; then
    (umask 077 && printf '%s' "$LOVESEAT_PREVIEW_ACCESS" > /tmp/loveseat/preview-access.json)
    init=',"initPage":["/usr/local/lib/loveseat/previewAccess.cjs"]'
  fi
  unset LOVESEAT_PREVIEW_ACCESS
  printf '{"browser":{"launchOptions":{"args":[%s]}%s}}' "$args" "$init" > /tmp/loveseat/playwright.json
fi

exec "loveseat-run-${LOVESEAT_VENDOR:-claude}"
