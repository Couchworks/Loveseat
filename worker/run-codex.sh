#!/bin/sh
# Runs Codex on the Brief in the clone the entrypoint made.
set -eu
umask 077

# A subscription Runner's volume is mounted at CODEX_HOME with its ChatGPT sign-in in auth.json, which Codex refreshes
# there. config.toml sits beside it and holds no secret (the tokens stay in the environment), so each Run rewrites
# it, as Sofa does, and the sign-in is never touched.
# An API key Runner never sees its key: Codex talks to Sofa Lite's forwarder as a custom provider, with this Run's
# forwarder token, and the forwarder swaps it for the key.
home="${CODEX_HOME:?}"
toml() { printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')"; }

{
  echo "model = $(toml "$SOFA_MODEL")"
  if [ -n "${SOFA_EFFORT:-}" ]; then
    echo "model_reasoning_effort = $(toml "$SOFA_EFFORT")"
  fi
  if [ -n "${SOFA_OPENAI_BASE_URL:-}" ]; then
    echo 'model_provider = "sofa"'
  else
    echo 'forced_login_method = "chatgpt"'
    echo 'cli_auth_credentials_store = "file"'
  fi
  # The container is the sandbox.
  echo 'approval_policy = "never"'
  echo 'sandbox_mode = "danger-full-access"'
  echo 'check_for_update_on_startup = false'
  echo
  # Commands need GH_TOKEN for gh, which Codex's default excludes (*TOKEN*) would drop; the Run's own token stays out.
  echo '[shell_environment_policy]'
  echo 'inherit = "all"'
  echo 'ignore_default_excludes = true'
  echo 'exclude = ["SOFA_RUN_TOKEN", "SOFA_FORWARD_TOKEN"]'
  if [ -n "${SOFA_OPENAI_BASE_URL:-}" ]; then
    echo
    echo '[model_providers.sofa]'
    echo 'name = "OpenAI through Sofa Lite"'
    echo "base_url = $(toml "$SOFA_OPENAI_BASE_URL")"
    echo 'env_key = "SOFA_FORWARD_TOKEN"'
    echo 'wire_api = "responses"'
  fi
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

exec codex exec --json --ephemeral --strict-config --skip-git-repo-check "$SOFA_PROMPT" < /dev/null
