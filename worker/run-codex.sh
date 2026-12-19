#!/bin/sh
# Runs Codex on the Brief in the clone the entrypoint made.
set -eu
umask 077

# A subscription Runner's volume is mounted at CODEX_HOME with its ChatGPT sign-in in auth.json, which Codex refreshes
# there. config.toml sits beside it and holds no secret (the Run token stays in SOFA_RUN_TOKEN), so each Run rewrites
# it, as Sofa does, and the sign-in is never touched.
home="${CODEX_HOME:?}"
toml() { printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"; }

login='chatgpt'
[ -n "${OPENAI_API_KEY:-}" ] && login='api'

{
  echo "model = $(toml "$SOFA_MODEL")"
  echo "forced_login_method = \"$login\""
  echo 'cli_auth_credentials_store = "file"'
  # The container is the sandbox.
  echo 'approval_policy = "never"'
  echo 'sandbox_mode = "danger-full-access"'
  echo 'check_for_update_on_startup = false'
  echo
  # Commands need GH_TOKEN for gh, which Codex's default excludes (*TOKEN*) would drop; the Run's own token stays out.
  echo '[shell_environment_policy]'
  echo 'inherit = "all"'
  echo 'ignore_default_excludes = true'
  echo 'exclude = ["SOFA_RUN_TOKEN", "OPENAI_API_KEY"]'
  echo
  echo '[analytics]'
  echo 'enabled = false'
  echo
  echo '[feedback]'
  echo 'enabled = false'
  if [ -n "${SOFA_MCP_URL:-}" ] && [ -n "${SOFA_RUN_TOKEN:-}" ]; then
    echo
    echo '[mcp_servers.sofa]'
    echo "url = $(toml "$SOFA_MCP_URL")"
    echo 'bearer_token_env_var = "SOFA_RUN_TOKEN"'
    echo 'required = true'
    echo 'default_tools_approval_mode = "approve"'
  fi
  if [ "${SOFA_BROWSER:-}" = 1 ]; then
    echo
    echo '[mcp_servers.playwright]'
    echo 'command = "playwright-mcp"'
    echo 'args = ["--headless", "--browser", "chromium", "--no-sandbox", "--isolated", "--output-dir", "/tmp/sofa/browser", "--config", "/tmp/sofa/playwright.json"]'
    echo 'required = true'
    echo 'default_tools_approval_mode = "approve"'
  fi
} > "$home/config.toml"

if [ "$login" = api ]; then
  # An API-key Runner has no volume: the key goes into this container's own CODEX_HOME and leaves the environment.
  printenv OPENAI_API_KEY | codex login --with-api-key >&2
  unset OPENAI_API_KEY
fi

exec codex exec --json --ephemeral --strict-config --skip-git-repo-check "$SOFA_PROMPT" < /dev/null
