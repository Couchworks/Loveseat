# Build from the worker folder so it shares the real entrypoint and run scripts:
#   docker build -t sofa-lite-worker-stub -f worker/stub/Dockerfile worker
# It plays Claude Code or Codex, as SOFA_VENDOR says, so one image serves both vendors' Runners.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m worker && mkdir /work /claude /codex && chown worker /work /claude /codex
COPY entrypoint.sh /usr/local/bin/sofa-entrypoint
COPY run-claude.sh /usr/local/bin/sofa-run-claude
COPY run-codex.sh /usr/local/bin/sofa-run-codex
COPY sofa-upload.mjs /usr/local/bin/sofa-upload
COPY stub/transcript.jsonl stub/codex-transcript.jsonl stub/screenshot.png /usr/local/lib/sofa-stub/
COPY stub/site /usr/local/lib/sofa-stub/site
COPY stub/agent.mjs stub/claude.mjs stub/codex.mjs stub/mcp.mjs stub/play.mjs stub/showcase.mjs /usr/local/lib/sofa-stub/
RUN ln -s /usr/local/lib/sofa-stub/claude.mjs /usr/local/bin/claude \
 && ln -s /usr/local/lib/sofa-stub/codex.mjs /usr/local/bin/codex \
 && chmod +x /usr/local/lib/sofa-stub/claude.mjs /usr/local/lib/sofa-stub/codex.mjs
ENV CLAUDE_CONFIG_DIR=/claude CODEX_HOME=/codex
USER worker
WORKDIR /work
ENTRYPOINT ["sofa-entrypoint"]
