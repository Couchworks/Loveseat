#!/bin/sh
# Runs Claude Code on the Brief in the clone the entrypoint made.
set -eu
umask 077

# A Run on a Work Item reaches Loveseat's MCP server (read_work_item, ask, finish, uploads) with its own bearer token.
if [ -n "${LOVESEAT_MCP_URL:-}" ] && [ -n "${LOVESEAT_RUN_TOKEN:-}" ]; then
  mkdir -p /tmp/loveseat
  browser=''
  if [ "${LOVESEAT_BROWSER:-}" = 1 ]; then
    browser=',"playwright":{"type":"stdio","command":"playwright-mcp","args":["--headless","--browser","chromium","--no-sandbox","--isolated","--output-dir","/tmp/loveseat/browser","--config","/tmp/loveseat/playwright.json"]}'
  fi
  printf '{"mcpServers":{"loveseat":{"type":"http","url":"%s","headers":{"Authorization":"Bearer %s"}}%s}}' \
    "$LOVESEAT_MCP_URL" "$LOVESEAT_RUN_TOKEN" "$browser" > /tmp/loveseat/mcp.json
  set -- --mcp-config /tmp/loveseat/mcp.json --strict-mcp-config
fi

if [ -n "${LOVESEAT_EFFORT:-}" ]; then
  set -- "$@" --effort "$LOVESEAT_EFFORT"
fi

# An API key Runner's requests go through Loveseat's forwarder: ANTHROPIC_BASE_URL is the forwarder and
# ANTHROPIC_API_KEY only this Run's forwarder token, which the forwarder swaps for the key.
exec claude -p "$LOVESEAT_PROMPT" --model "$LOVESEAT_MODEL" --output-format stream-json --verbose \
  --no-session-persistence --permission-mode bypassPermissions "$@" < /dev/null
