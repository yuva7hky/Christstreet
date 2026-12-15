# CHRIST STREET – DEVELOPMENT PLAN

> **Strict Phase Rule:** Phases are executed in strict sequential order. Each phase requires verification and user approval before starting the next.

## Phase Overview

| Phase | Name | Status |
|---|---|---|
| **Phase 0** | Project Audit and Architecture | **Completed** |
| **Phase 1** | 3D Christmas Village + Resident Plot Layout | **Completed (Awaiting Approval)** |
| **Phase 2** | Complete Resident House Generation (Instanced 419+ Houses) | Pending |
| **Phase 3** | Avatar Customisation, Animations & Interaction | Pending |
| **Phase 4** | Supabase Database, RLS & Verification | Pending |
| **Phase 5** | Multiplayer (Presence, Broadcast & Interpolation) | Pending |
| **Phase 6** | Smart Player Discovery (Panel, Minimap, Meet Everyone) | Pending |
| **Phase 7** | Mini-Games (Snowball Fight, Find the Gifts, Christmas Memory) | Pending |
| **Phase 8** | Community Features (Wish Wall, Gifts, Secret Santa, Challenges) | Pending |
| **Phase 9** | Final Optimisation & Cross-Browser QA | Pending |
| **Phase 10** | Production Build & Deployment (`christstreet.rajtechit.in`) | Pending |

---

## Detailed Phase Checklist

### Phase 0 – Project Audit and Architecture
- [x] Inspect `ChristStreet` workspace and toolchain (`Node v22.21.0`, `npm 10.9.4`, `Git 2.51.1`)
- [x] Inspect `followers_1.json` structure safely without exposing follower data (`419` valid unique records)
- [x] Define modular folder architecture and dependency plan
- [x] Configure `.gitignore` and `.env.example` for privacy and credential hygiene
- [x] Write `README.md`, `MASTER_PROMPT.md`, `ARCHITECTURE.md`, `DEVELOPMENT_PLAN.md`, `CHANGELOG.md`, and `docs/*`

### Phase 1 – 3D Christmas Village + Resident Plot Layout
- [x] Initialize Vite + React + TypeScript + Tailwind CSS + Three.js / R3F / Drei
- [x] Implement `scripts/parseFollowers.ts` and generate local `private-data/` outputs (`419` unique residents, idempotency verified)
- [x] Implement deterministic `src/lib/plotGenerator.ts` (`450` plots verified with `0` overlaps)
- [x] Build Central Christmas Plaza, walkable roads, trees, snowmen, lamps, and decorations
- [x] Render 5 sample resident houses with fenced compounds and nameboards (no private follower bundle)
- [x] Implement 1 controllable low-poly avatar with desktop (WASD/Arrows/Space) + mobile joystick controls
- [x] Implement bounded `IsometricCamera` with smooth follow and zoom
- [x] Implement lightweight snowfall and collision checks
- [ ] Live Chrome visual & mobile viewport QA (pending user browser check; Vite dev server & production build verified)

### Phase 2 – Complete Resident House Generation
- [ ] Support full validated resident count (`419+` scalable) via `HousesInstanced.tsx`
- [ ] Reuse geometry/materials and instance fences/props to keep draw calls low
- [ ] Add proximity-culled house nameboards
- [ ] Verify layout density, street walkability, and FPS stability

### Phase 3 – Avatar and Interaction
- [ ] Build `AvatarCustomizer.tsx` (body color, hat style, scarf color, accessories)
- [ ] Implement full animation states (idle, walk, run, jump, wave, dance, sit)
- [ ] Add floating `PlayerNameTag` and emote triggers

### Phase 4 – Supabase Database
- [ ] Author `supabase/schema.sql` (`profiles`, `houses`, `avatar_settings`, `wish_wall`, `gifts`, `game_scores`)
- [ ] Configure strict Row Level Security (RLS) policies and indexes
- [ ] Import verified residents via server-side/admin SQL (`private-data/seed_houses.sql`)
- [ ] Implement `UsernameEntry.tsx` + `Verification.tsx` claim flow (plus optional guest exploration)

### Phase 5 – Multiplayer
- [ ] Implement `useMultiplayerPresence.ts` for online/offline session tracking
- [ ] Implement `usePlayerBroadcast.ts` (~100–150ms movement/state broadcast)
- [ ] Implement `useRemotePlayers.ts` with smooth position/rotation interpolation & stale cleanup
- [ ] Handle reconnects, tab visibility changes, and mobile sleep/resume

### Phase 6 – Player Discovery
- [ ] Build `OnlinePlayersPanel.tsx` (real online count, player selection, locator)
- [ ] Implement "Meet Everyone" smooth camera focus + route indicator to Central Plaza
- [ ] Build lightweight 2D Canvas/HTML `Minimap.tsx`

### Phase 7 – Mini-Games
- [ ] `SnowballFight.tsx`
- [ ] `FindTheGifts.tsx`
- [ ] `ChristmasMemory.tsx`

### Phase 8 – Community Features
- [ ] `WishWallModal.tsx`, virtual Gift System, Leaderboards, Secret Santa, Daily Challenges, Postcard Snap

### Phase 9 – Final Optimisation
- [ ] High / Medium / Low quality presets, mobile Safari & Instagram in-app browser testing, security audit

### Phase 10 – Deployment
- [ ] Production build, Vercel/Cloudflare Pages deployment, DNS & SSL verification for `https://christstreet.rajtechit.in`
