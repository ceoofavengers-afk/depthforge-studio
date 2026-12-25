FROM node:22-bookworm-slim
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

WORKDIR /app
COPY pnpm-workspace.yaml package.json turbo.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm install --filter @depthforge/web... --no-frozen-lockfile
RUN pnpm --filter @depthforge/shared build && pnpm --filter @depthforge/remotion-engine build && pnpm --filter @depthforge/web build

EXPOSE 3000
CMD ["pnpm", "--filter", "@depthforge/web", "start"]
