# CHRIST STREET – MASTER DEVELOPMENT & ARCHITECTURE PROMPT

**Project:** CHRIST STREET  
**Tagline:** 420 Followers. One Virtual Christmas World.  
**Domain:** https://christstreet.rajtechit.in  
**Developer:** RAJ TECH IT  
**Development Environment:** Google Antigravity  
**Project Type:** Browser-Based Multiplayer 3D Christmas Social Game

---

## 1. ROLE & ENGINEERING STANDARDS

- Act as a Senior Full-Stack Creative Technologist, Three.js / React Three Fiber Performance Architect, Multiplayer Game Engineer, Supabase Database Architect, and UI/UX Designer.
- Build CHRIST STREET as an actual playable browser-based 3D multiplayer social game (not a traditional website with a 3D background).
- Code must be modular, reusable, maintainable, scalable, properly typed, well documented, easy to debug, and optimised for desktop and mobile.

## 2. PROJECT VISION

- Shared virtual Christmas town for the Instagram community (~420 followers; actual validated count calculated dynamically from the dataset).
- Every registered resident gets: unique Instagram username identity, permanent individual house, small private compound, character/avatar, and designated spawn location outside their house.
- All residents belong to ONE shared virtual world.
- Only currently online players appear as active characters; offline residents' houses remain visible while offline avatars do not appear.
- Core concept: **ONE WORLD. ONE CHRISTMAS STREET. EVERYONE HAS A HOME.**

## 3. IMPORTANT GAME DESIGN DECISIONS

- **Graphics Style:** Cute, polished, low-poly 3D Christmas village aesthetic (Christmas red, forest green, snow white, warm golden yellow, soft pastel accents, nighttime ambience, warm glowing lights, snow-covered roads). Avoid heavy photorealistic graphics.
- **Camera System:** Default isometric 3D angled top-down camera, smooth follow, adjustable zoom, bounded movement, no clipping through houses/objects, keeps nearby streets and players visible, smooth transitions when locating players. Optional third-person mode is a future enhancement.
- **House & Compound System:** Individual house appearance, small fenced compound, front gate, front pathway, Instagram username nameboard, Christmas decorations, snow-covered roof, small garden, Christmas lights, designated spawn position outside house inside compound. No house interiors in initial MVP.
- **World Layout:** One connected Christmas village with compact residential neighbourhoods connected to the central plaza through walkable roads:
  1. North Street
  2. Snowflake Street
  3. Candy Cane Street
  4. Central Christmas Plaza
  5. Santa's Workshop
  6. Christmas Cafe
  7. Snowman Park
  8. Gift Collection Zone
  9. Mini-game Arena

## 4. TECH STACK (FREE-TIER & OPEN-SOURCE ONLY)

- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **3D Engine:** Three.js, @react-three/fiber, @react-three/drei
- **Database:** Supabase PostgreSQL + Row Level Security
- **Multiplayer:** Supabase Realtime Presence + Broadcast
- **Deployment:** Vercel or Cloudflare Pages
- **Assets:** Kenney game assets, Blender, procedural low-poly / open-source assets

## 5. ARCHITECTURE & DATA RULES

- Follow the documented modular folder structure under `src/`, `scripts/`, `private-data/`, `docs/`, and `supabase/`.
- Keep 3D components separate from HTML UI, multiplayer logic separate from character rendering, database logic separate from UI, and movement input separate from movement physics.
- `scripts/parseFollowers.ts` reads `followers_1.json` locally, supports multiple `string_list_data` entries, normalises/deduplicates case-insensitively, generates deterministic resident IDs, and outputs `private-data/initialResidents.json` and `private-data/seed_houses.sql` without logging private follower lists or exposing them in public frontend code.
- `src/lib/plotGenerator.ts` deterministically assigns non-overlapping plots with walkable streets so existing residents retain their houses when new followers are added.

## 6. PHASES (STRICT SEQUENCE)

- **Phase 0:** Project Audit and Architecture
- **Phase 1:** 3D Christmas Village + Resident Plot Layout (sample residents only; no multiplayer yet)
- **Phase 2:** Complete Resident House Generation (instanced rendering for full dataset)
- **Phase 3:** Avatar and Interaction
- **Phase 4:** Supabase Database + Registration & Verification
- **Phase 5:** Multiplayer (Presence + Broadcast + Interpolation)
- **Phase 6:** Player Discovery (Online Panel, Meet Everyone, 2D Minimap)
- **Phase 7:** Mini-Games (Snowball Fight, Find the Gifts, Christmas Memory)
- **Phase 8:** Community Features (Wish Wall, Gifts, Leaderboard, Secret Santa, Invitations, Daily Challenges)
- **Phase 9:** Final Optimisation (Desktop/Mobile quality presets, compatibility, security)
- **Phase 10:** Deployment (`christstreet.rajtechit.in`)
