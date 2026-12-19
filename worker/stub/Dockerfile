# Build from the worker folder so it shares the real entrypoint:
#   docker build -t sofa-lite-worker-stub -f worker/stub/Dockerfile worker
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m worker && mkdir /work /claude && chown worker /work /claude
COPY entrypoint.sh /usr/local/bin/sofa-entrypoint
COPY stub/transcript.jsonl /usr/local/lib/sofa-stub/transcript.jsonl
COPY stub/claude.mjs stub/mcp.mjs stub/play.mjs /usr/local/lib/sofa-stub/
RUN ln -s /usr/local/lib/sofa-stub/claude.mjs /usr/local/bin/claude && chmod +x /usr/local/lib/sofa-stub/claude.mjs
ENV CLAUDE_CONFIG_DIR=/claude
USER worker
WORKDIR /work
ENTRYPOINT ["sofa-entrypoint"]
