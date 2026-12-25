<div align="center">

# DepthForge Studio

**Production-grade full-stack 2.5D Animated Text-to-Video Generator (9:16 Vertical · 1080×1920 · 30/60fps)**

Build Zack D. Films / Instagram Reels / YouTube Shorts style animated explainers from a single prompt using **Next.js**, **Remotion 4**, **React Three Fiber**, **BullMQ/Redis**, **Kokoro / Edge-TTS**, **Whisper**, **Flux / SDXL + Depth Anything V2**, and **FFmpeg**.

[![CI](https://github.com/ceoofavengers-afk/depthforge-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/ceoofavengers-afk/depthforge-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](./LICENSE)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Remotion 4](https://img.shields.io/badge/Remotion-4.0-0B84F3.svg)](https://www.remotion.dev/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000.svg)](https://nextjs.org/)

</div>

---

## Key Features

- **Viral Script Engine** — Generates structured retention arcs (`hook` → `setup` → `escalation` → `twist` → `payoff` → `cta`) via OpenAI or a zero-key deterministic retention builder.
- **2.5D Parallax Storyboard Engine** — Converts scripts into timed scenes with Z-depth parallax layers, Motion Canvas-inspired camera dolly/pan/tilt/roll/FOV keyframes, volumetric god rays, focal archetypes, and Opus-style transitions.
- **Live 9:16 Remotion + R3F Preview Studio** — Edit scripts, scene depth stacks, camera keyframes, SFX cues, and Hormozi-style word-level captions in real time with toggleable TikTok/Reels/Shorts safe-area guides and WebGL / CSS 3D safe mode.
- **Voiceover & Word-Level Captions** — Kokoro / Edge-TTS adapter with Whisper CPP (`-ml 1 --split-on-word`) alignment and a clean procedural WAV + prosody timestamp fallback when binaries aren't installed.
- **AI Image & Depth-Map Layer Generation** — Flux (`fal.ai`), SDXL (`HuggingFace` / `Replicate`), and Depth Anything V2 provider abstraction with aligned procedural 1080×1920 RGB + grayscale depth-map SVG fallbacks.
- **Real Headless Rendering & Audio Mixing** — `@remotion/bundler` + `@remotion/renderer` (cached bundle, absolute Chrome/Chromium detection, live frame progress) paired with an FFmpeg `-filter_complex` pipeline featuring `sidechaincompress` background music ducking and per-scene `adelay` SFX cue mixing (`bass-drop`, `whoosh`, `heartbeat`, `tick`, `shutter`, `riser`).
- **Scalable Queue Architecture** — BullMQ + Redis render queue with automatic in-process fallback for frictionless local development.

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js Studio UI<br/>(apps/web · @remotion/player)"] -->|REST /api/v1| API["Fastify API Server<br/>(apps/api)"]
  API --> Script["Script & Storyboard<br/>Generators"]
  API --> Voice["Voiceover & Whisper<br/>(Kokoro / Edge-TTS)"]
  API --> Depth["AI Layer Service<br/>(Flux/SDXL + Depth Anything V2)"]
  API --> Queue["BullMQ / Redis<br/>(or in-process fallback)"]
  Queue --> Worker["Render Pipeline<br/>@remotion/bundler + @remotion/renderer"]
  Engine["@depthforge/remotion-engine<br/>(R3F / Three.js 2.5D)"] -.-> UI
  Engine -.-> Worker
  Worker --> FFmpeg["FFmpeg Filtergraph<br/>(SFX adelay + BGM ducking)"]
  FFmpeg --> Output["1080×1920 H.264/H.265 MP4<br/>+ manifest.json"]
```

## Monorepo Layout

```text
depthforge-studio/
├── packages/
│   ├── shared/              # Zod schemas, 9:16 safe-area bounds, Opus motion/style catalog, demo preset
│   └── remotion-engine/     # Remotion 4 + React Three Fiber 2.5D stage, transitions, Hormozi captions
├── apps/
│   ├── api/                 # Fastify REST API + BullMQ/Redis + TTS/Whisper + Flux/Depth + FFmpeg renderer
│   └── web/                 # Next.js 15 App Router + Tailwind CSS + live @remotion/player Studio UI
├── .github/                 # CI workflow, PR & issue templates
├── docker-compose.yml       # Redis + API + BullMQ worker + Web stack
└── .env.example             # Full environment variable reference
```

---

## REST API Reference (`/api/v1`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Service, queue backend, LLM, TTS, Whisper, image, depth, and renderer status |
| `GET` | `/api/v1/catalog` | Visual styles, transition presets, safe-area specs, and voice presets |
| `POST` | `/api/v1/scripts/generate` | Topic prompt → viral hook, retention beats, narration, and CTA |
| `POST` | `/api/v1/storyboard/generate` | Script → timed 2.5D scenes with depth layers, camera keyframes, lighting & transitions |
| `POST` | `/api/v1/audio/voiceover` | Script → Kokoro/Edge-TTS narration audio + Whisper word-level timestamps |
| `POST` | `/api/v1/assets/depth-layers` | Prompt → Flux/SDXL image + Depth Anything V2 depth map (or aligned procedural SVGs) |
| `POST` | `/api/v1/render/video` | Enqueue 1080×1920 MP4 render with SFX cues & sidechain BGM ducking |
| `GET` | `/api/v1/jobs/:id` | Live progress, `renderEngine`, `sfxEvents`, `filterComplex`, and download URL |
| `GET` | `/api/v1/jobs/:id/download` | Stream rendered `1080×1920` MP4 |
| `GET` | `/api/v1/jobs/:id/manifest` | Reproducible render manifest JSON |
| `GET` | `/api/v1/assets/:filename` | Serve generated RGB artwork & depth maps |
| `GET` | `/api/v1/audio/:filename` | Serve synthesized narration audio |

### Quick API Example

```bash
curl -sS -X POST http://localhost:4000/api/v1/scripts/generate \
  -H 'Content-Type: application/json' \
  -d '{"topic":"Why lightning zigzags across the sky","targetDurationSec":30,"tone":"curiosity-shock"}'
```

---

## Quick Start

### Local Development

```bash
git clone https://github.com/ceoofavengers-afk/depthforge-studio.git
cd depthforge-studio
cp .env.example .env

pnpm install
pnpm build

# Start API (http://localhost:4000) and Studio UI (http://localhost:3000)
pnpm dev:api
pnpm dev:web
```

### Full Docker Stack (Redis + BullMQ Worker + FFmpeg)

```bash
cp .env.example .env
pnpm docker:stack
```

### Deploy Frontend to Vercel

The Studio UI (`apps/web`) is preconfigured for Vercel via [apps/web/vercel.json](./apps/web/vercel.json) and works publicly right away using browser-local preview mode (scripts, storyboards, depth-layer SVGs, and live 9:16 Remotion + R3F player).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fceoofavengers-afk%2Fdepthforge-studio&root-directory=apps%2Fweb)

1. Import `ceoofavengers-afk/depthforge-studio` in Vercel.
2. Set **Root Directory** to `apps/web` (Vercel picks up `apps/web/vercel.json` automatically).
3. *(Optional)* To enable server-side MP4 rendering, host `apps/api` with Docker (FFmpeg + Redis) on Railway/Render/Fly.io/Cloud Run and set `NEXT_PUBLIC_API_URL` in Vercel project settings.

### Use on Mobile (Installable PWA)

DepthForge Studio ships as an installable Progressive Web App with a responsive mobile layout (compact header + bottom tab bar for **Preview**, **Prompt**, **Edit**, and **Export**).

1. **Over local Wi-Fi (quick preview):**
   ```bash
   pnpm --filter @depthforge/web dev:lan
   ```
   Open `http://<YOUR_COMPUTER_LAN_IP>:3000` on your phone (same Wi-Fi network). Set `NEXT_PUBLIC_API_URL=http://<YOUR_COMPUTER_LAN_IP>:4000` in `.env` if you also want mobile requests to hit your local API.
   *(Note: Browsers require HTTPS or `localhost` to activate the Service Worker and native install banner.)*
2. **Deployed HTTPS (full app install):**
   - **Android (Chrome / Edge):** Open your deployed HTTPS URL → tap **Install** in the header (or browser menu → **Install app** / **Add to Home screen**).
   - **iOS (Safari):** Open your deployed HTTPS URL → tap **Share** → **Add to Home Screen** → **Add** to launch fullscreen with the DepthForge icon and safe-area layout.

### Graceful Local Fallbacks

Every external service degrades cleanly for zero-key development:

| Subsystem | Production Adapter | Local Fallback |
| --- | --- | --- |
| Queue | BullMQ + Redis | In-process async queue |
| Script LLM | OpenAI (`OPENAI_API_KEY`) | Deterministic retention-arc builder |
| TTS / Captions | Kokoro / Edge-TTS + Whisper CPP | Procedural WAV + prosody word timestamps |
| Image / Depth | Flux (`FAL_KEY`) / SDXL (`REPLICATE_API_TOKEN`, `HUGGINGFACE_TOKEN`) + Depth Anything V2 | Style-matched 1080×1920 procedural RGB & depth SVGs |
| Video Render | `@remotion/bundler` + `@remotion/renderer` + system FFmpeg (`sidechaincompress` + `adelay` SFX) | Remotion MP4 (without mux) → FFmpeg compositor → `manifest.json` |

---

## Referenced Open-Source Patterns

| Repository | Pattern Integrated |
| --- | --- |
| `gyoridavid/short-video-maker` | Kokoro TTS / Edge-TTS + Whisper CPP word-level alignment + FFmpeg + Remotion REST pipeline |
| `GovinduSasanka/opus-motion-library` | Style engine, deterministic seeded randomness, transitions catalog, and reusable recipes |
| `social-media-skills/remotion-shorts-skill` | 1080×1920 Reels / Shorts / TikTok safe-area exclusion layout |
| `remotion-dev/remotion` | Frame-accurate compositions, `@remotion/player`, `@remotion/bundler`, and `@remotion/renderer` |
| `pmndrs/react-three-fiber` | 2.5D parallax depth stage, procedural sculptural archetypes, volumetric fog, and camera rig |
| `motion-canvas/motion-canvas` | Camera dolly/pan/tilt/roll/FOV keyframe curve evaluation |

---

## Contributing & Security

- See [CONTRIBUTING.md](./CONTRIBUTING.md) for monorepo workflow and PR checks.
- See [SECURITY.md](./SECURITY.md) for responsible disclosure and secret hygiene.
- Licensed under the [MIT License](./LICENSE).
