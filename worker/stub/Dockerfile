# Build from the worker folder so it shares the real entrypoint:
#   docker build -t sofa-lite-worker-stub -f worker/stub/Dockerfile worker
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m worker && mkdir /work /claude && chown worker /work /claude
COPY entrypoint.sh /usr/local/bin/sofa-entrypoint
COPY sofa-upload.mjs /usr/local/bin/sofa-upload
COPY stub/transcript.jsonl stub/screenshot.png /usr/local/lib/sofa-stub/
COPY stub/site /usr/local/lib/sofa-stub/site
COPY stub/claude.mjs stub/mcp.mjs stub/play.mjs stub/showcase.mjs /usr/local/lib/sofa-stub/
RUN ln -s /usr/local/lib/sofa-stub/claude.mjs /usr/local/bin/claude && chmod +x /usr/local/lib/sofa-stub/claude.mjs
ENV CLAUDE_CONFIG_DIR=/claude
USER worker
WORKDIR /work
ENTRYPOINT ["sofa-entrypoint"]
