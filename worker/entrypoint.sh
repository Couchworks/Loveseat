#!/bin/sh
# With arguments, run them instead of a Run: `claude --version`, `claude auth login`.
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

# A Run on a Work Item reaches Sofa Lite's MCP server (read_work_item, ask, finish) with its own bearer token.
if [ -n "${SOFA_MCP_URL:-}" ] && [ -n "${SOFA_RUN_TOKEN:-}" ]; then
  mkdir -p /tmp/sofa
  printf '{"mcpServers":{"sofa":{"type":"http","url":"%s","headers":{"Authorization":"Bearer %s"}}}}' \
    "$SOFA_MCP_URL" "$SOFA_RUN_TOKEN" > /tmp/sofa/mcp.json
  set -- --mcp-config /tmp/sofa/mcp.json --strict-mcp-config
fi

exec claude -p "$SOFA_PROMPT" --model "$SOFA_MODEL" --output-format stream-json --verbose \
  --no-session-persistence --permission-mode bypassPermissions "$@" < /dev/null
