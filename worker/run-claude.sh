#!/bin/sh
# Runs Claude Code on the Brief in the clone the entrypoint made.
set -eu
umask 077

# A Run on a Work Item reaches Sofa Lite's MCP server (read_work_item, ask, finish, uploads) with its own bearer token.
if [ -n "${SOFA_MCP_URL:-}" ] && [ -n "${SOFA_RUN_TOKEN:-}" ]; then
  mkdir -p /tmp/sofa
  browser=''
  if [ "${SOFA_BROWSER:-}" = 1 ]; then
    browser=',"playwright":{"type":"stdio","command":"playwright-mcp","args":["--headless","--browser","chromium","--no-sandbox","--isolated","--output-dir","/tmp/sofa/browser","--config","/tmp/sofa/playwright.json"]}'
  fi
  printf '{"mcpServers":{"sofa":{"type":"http","url":"%s","headers":{"Authorization":"Bearer %s"}}%s}}' \
    "$SOFA_MCP_URL" "$SOFA_RUN_TOKEN" "$browser" > /tmp/sofa/mcp.json
  set -- --mcp-config /tmp/sofa/mcp.json --strict-mcp-config
fi

if [ -n "${SOFA_EFFORT:-}" ]; then
  set -- "$@" --effort "$SOFA_EFFORT"
fi

# An API key Runner's requests go through Sofa Lite's forwarder: ANTHROPIC_BASE_URL is the forwarder and
# ANTHROPIC_API_KEY only this Run's forwarder token, which the forwarder swaps for the key.
exec claude -p "$SOFA_PROMPT" --model "$SOFA_MODEL" --output-format stream-json --verbose \
  --no-session-persistence --permission-mode bypassPermissions "$@" < /dev/null
