# CHRIST STREET

**420 Followers. One Virtual Christmas World.**  
**Domain:** https://christstreet.rajtechit.in  
**Developer:** RAJ TECH IT

> **ONE WORLD. ONE CHRISTMAS STREET. EVERYONE HAS A HOME.**

---

## Overview

CHRIST STREET is a browser-based, low-poly 3D multiplayer Christmas social game built for an Instagram community. Every registered resident receives a permanent home and fenced compound inside one connected virtual winter village, while only currently online players appear as active avatars walking, gathering, and playing together in real time.

## Current Project Status

- **Current Phase:** Phase 0 – Project Audit and Architecture (Complete, awaiting Phase 1 approval)
- **Toolchain Verified:** Node.js `v22.21.0`, npm `10.9.4`, Git `2.51.1`
- **Validated Dataset:** `followers_1.json` audited locally (`419` unique valid residents, kept private and gitignored)

---

## Planned Tech Stack (Free-Tier & Open-Source Only)

- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **3D Engine:** Three.js, `@react-three/fiber`, `@react-three/drei`
- **Database & Auth:** Supabase PostgreSQL with Row Level Security (RLS)
- **Multiplayer:** Supabase Realtime (Presence + Broadcast)
- **Hosting:** Vercel or Cloudflare Pages (`christstreet.rajtechit.in`)

---

## Documentation Map

- [MASTER_PROMPT.md](./MASTER_PROMPT.md) — Complete original project specification
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Module responsibilities, data flow, and dependency plan
- [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) — Phase 0–10 roadmap and completion criteria
- [CHANGELOG.md](./CHANGELOG.md) — Phase-by-phase change history
- [docs/GAME_DESIGN.md](./docs/GAME_DESIGN.md) — World layout, camera, movement, and aesthetic rules
- [docs/DATABASE_DESIGN.md](./docs/DATABASE_DESIGN.md) — Supabase schema, relationships, and RLS policies
- [docs/MULTIPLAYER_DESIGN.md](./docs/MULTIPLAYER_DESIGN.md) — Realtime Presence/Broadcast architecture
- [docs/PERFORMANCE_GUIDE.md](./docs/PERFORMANCE_GUIDE.md) — Instancing, draw-call budgets, and mobile presets

---

## Planned Setup & Run Commands (Available starting Phase 1)

```bash
# 1. Install dependencies (Phase 1)
npm install

# 2. Configure environment variables (optional for local Phase 1 prototype)
cp .env.example .env

# 3. Parse private follower export locally (Phase 1)
npx tsx scripts/parseFollowers.ts

# 4. Start local development server (Phase 1)
npm run dev

# 5. Typecheck & build for production
npm run build
```

---

## Privacy & Security Notice

`followers_1.json` and `private-data/` contain private Instagram follower export data. Both are excluded via `.gitignore` and must never be committed to version control or bundled into `src/` or `public/`.
