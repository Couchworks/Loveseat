# Targets: `claude` (Claude Code) and `codex` (Codex), on the same base.
FROM node:22-slim AS base
ARG TARGETARCH
ARG GH_VERSION=2.108.0
ARG PLAYWRIGHT_VERSION=1.65.0
ARG PLAYWRIGHT_MCP_VERSION=0.0.86
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN apt-get update && apt-get install -y --no-install-recommends git git-lfs ca-certificates curl \
 && rm -rf /var/lib/apt/lists/* \
 && git lfs install --system
RUN curl -fsSL "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_linux_${TARGETARCH}.tar.gz" \
    | tar -xz -C /tmp \
 && mv "/tmp/gh_${GH_VERSION}_linux_${TARGETARCH}/bin/gh" /usr/local/bin/gh \
 && rm -rf "/tmp/gh_${GH_VERSION}_linux_${TARGETARCH}"
# The Showcaser's browser: Playwright's Chromium for `playwright screenshot`, and the Playwright MCP with its own.
RUN npm install -g "playwright@${PLAYWRIGHT_VERSION}" \
 && playwright install --with-deps --only-shell chromium \
 && rm -rf /var/lib/apt/lists/* \
 && chmod -R a+rX "$PLAYWRIGHT_BROWSERS_PATH"
RUN npm install -g "@playwright/mcp@${PLAYWRIGHT_MCP_VERSION}" \
 && playwright-mcp install-browser chrome-for-testing \
 && chmod -R a+rX "$PLAYWRIGHT_BROWSERS_PATH"
RUN useradd -m worker && mkdir /work && chown worker /work
COPY entrypoint.sh /usr/local/bin/loveseat-entrypoint
COPY run-claude.sh /usr/local/bin/loveseat-run-claude
COPY run-codex.sh /usr/local/bin/loveseat-run-codex
COPY loveseat-upload.mjs /usr/local/bin/loveseat-upload
COPY previewAccess.cjs /usr/local/lib/loveseat/previewAccess.cjs
ENV GH_PROMPT_DISABLED=1 GH_NO_UPDATE_NOTIFIER=1
WORKDIR /work
ENTRYPOINT ["loveseat-entrypoint"]

FROM base AS claude
ARG CLAUDE_CODE_VERSION=2.1.353
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}"
RUN mkdir /claude && chown worker /claude
ENV CLAUDE_CONFIG_DIR=/claude CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
USER worker

FROM base AS codex
ARG CODEX_VERSION=0.179.0
RUN npm install -g "@openai/codex@${CODEX_VERSION}"
RUN mkdir /codex && chown worker /codex
ENV CODEX_HOME=/codex
USER worker
