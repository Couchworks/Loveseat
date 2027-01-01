FROM node:24-slim AS build
# better-sqlite3 falls back to compiling when no prebuilt binary matches.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12.23.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build
RUN CI=true pnpm install --frozen-lockfile --prod

FROM node:24-slim
ENV NODE_ENV=production PORT=3000 DATABASE_PATH=/data/loveseat.db
WORKDIR /app
COPY --from=build /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/docs/repository.md ./docs/repository.md
COPY --from=build /app/apps/manager ./apps/manager
COPY --from=build /app/apps/web/dist ./apps/web/dist
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 3000
WORKDIR /app/apps/manager
CMD ["node", "src/index.ts"]
