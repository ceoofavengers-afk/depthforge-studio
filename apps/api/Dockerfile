FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

WORKDIR /app
COPY pnpm-workspace.yaml package.json turbo.json tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN pnpm install --filter @depthforge/api... --no-frozen-lockfile
RUN pnpm --filter @depthforge/shared build && pnpm --filter @depthforge/api build

EXPOSE 4000
CMD ["pnpm", "--filter", "@depthforge/api", "start"]
