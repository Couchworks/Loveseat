# Targets: `claude` now; `codex` and a Playwright layer join `base` in later milestones.
FROM node:22-slim AS base
ARG TARGETARCH
ARG GH_VERSION=2.108.0
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_linux_${TARGETARCH}.tar.gz" \
    | tar -xz -C /tmp \
 && mv "/tmp/gh_${GH_VERSION}_linux_${TARGETARCH}/bin/gh" /usr/local/bin/gh \
 && rm -rf "/tmp/gh_${GH_VERSION}_linux_${TARGETARCH}"
RUN useradd -m worker && mkdir /work && chown worker /work
COPY entrypoint.sh /usr/local/bin/sofa-entrypoint
ENV GH_PROMPT_DISABLED=1 GH_NO_UPDATE_NOTIFIER=1
WORKDIR /work
ENTRYPOINT ["sofa-entrypoint"]

FROM base AS claude
ARG CLAUDE_CODE_VERSION=2.1.353
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}"
RUN mkdir /claude && chown worker /claude
ENV CLAUDE_CONFIG_DIR=/claude CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1
USER worker
