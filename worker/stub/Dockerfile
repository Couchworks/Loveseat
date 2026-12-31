# Build from the worker folder so it shares the real entrypoint and run scripts:
#   docker build -t loveseat-worker-stub -f worker/stub/Dockerfile worker
# It plays Claude Code or Codex, as LOVESEAT_VENDOR says, so one image serves both vendors' Runners.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git git-lfs ca-certificates curl \
 && rm -rf /var/lib/apt/lists/* \
 && git lfs install --system
RUN useradd -m worker && mkdir /work /claude /codex && chown worker /work /claude /codex
COPY entrypoint.sh /usr/local/bin/loveseat-entrypoint
COPY run-claude.sh /usr/local/bin/loveseat-run-claude
COPY run-codex.sh /usr/local/bin/loveseat-run-codex
COPY loveseat-upload.mjs /usr/local/bin/loveseat-upload
COPY stub/transcript.jsonl stub/codex-transcript.jsonl stub/screenshot.png stub/capture.mp4 /usr/local/lib/loveseat-stub/
COPY stub/site /usr/local/lib/loveseat-stub/site
COPY stub/agent.mjs stub/claude.mjs stub/codex.mjs stub/mcp.mjs stub/play.mjs stub/showcase.mjs /usr/local/lib/loveseat-stub/
RUN ln -s /usr/local/lib/loveseat-stub/claude.mjs /usr/local/bin/claude \
 && ln -s /usr/local/lib/loveseat-stub/codex.mjs /usr/local/bin/codex \
 && chmod +x /usr/local/lib/loveseat-stub/claude.mjs /usr/local/lib/loveseat-stub/codex.mjs
ENV CLAUDE_CONFIG_DIR=/claude CODEX_HOME=/codex
USER worker
WORKDIR /work
ENTRYPOINT ["loveseat-entrypoint"]
