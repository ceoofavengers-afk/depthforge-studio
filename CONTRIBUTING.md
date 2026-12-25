# Contributing to DepthForge Studio

Thanks for contributing! DepthForge Studio is a `pnpm` monorepo structured around four workspace packages:

- `packages/shared` — Zod schemas, types, 9:16 safe-area specs, and motion/style catalogs
- `packages/remotion-engine` — Remotion 4 + React Three Fiber 2.5D composition engine
- `apps/api` — Fastify REST API, BullMQ worker, TTS/Whisper, AI depth-layer generator, and Remotion/FFmpeg render pipeline
- `apps/web` — Next.js App Router Studio UI with live `@remotion/player`

## Local Setup

```bash
cp .env.example .env
pnpm install
pnpm build
```

Run services individually during development:

```bash
pnpm dev:api      # http://localhost:4000
pnpm dev:web      # http://localhost:3000
pnpm dev:worker   # BullMQ worker (requires Redis)
```

## Pull Request Checklist

1. Keep changes scoped to a single concern or package when possible.
2. Never commit `.env` files, API tokens, rendered `.mp4`/`.wav` artifacts, or `models/`.
3. Verify `pnpm build` passes cleanly before opening a PR.
4. Keep external provider integrations (LLM, TTS, Whisper, Flux/SDXL, Depth Anything V2, Redis, FFmpeg) behind clean adapters with safe local fallbacks.
