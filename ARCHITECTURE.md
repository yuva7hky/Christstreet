# CHRIST STREET – TECHNICAL ARCHITECTURE

## 1. High-Level System Architecture

CHRIST STREET separates rendering, simulation, UI/HUD, multiplayer networking, and database persistence into independent layers so that the 3D scene runs smoothly at 60 FPS on desktop and remains playable on mobile devices without React re-render bottlenecks.

```text
+-------------------------------------------------------------------+
|                        Browser Client (Vite/React)                |
|                                                                   |
|  +------------------------+      +-----------------------------+  |
|  |   HTML / Tailwind UI   |      |    3D Game Canvas (R3F)     |  |
|  |  - GameHUD / Minimap   | <--> |  - ChristmasWorld           |  |
|  |  - OnlinePlayersPanel  |      |  - IsometricCamera          |  |
|  |  - MobileJoystick      |      |  - HousesInstanced          |  |
|  |  - Registration Modals |      |  - PlayerAvatar (Local/Rem) |  |
|  +-----------+------------+      +--------------+--------------+  |
|              |                                  |                 |
|              v                                  v                 |
|  +------------------------+      +-----------------------------+  |
|  |   Feature Hooks & Libs |      |  Mutable Frame State (Refs) |  |
|  |  - usePlayerMovement   | ---> |  - Local pos / rot / anim   |  |
|  |  - useMultiplayerPres. |      |  - Remote interp snapshots  |  |
|  |  - usePlayerBroadcast  |      |  - Collision AABBs / bounds |  |
|  |  - plotGenerator.ts    |      +-----------------------------+  |
|  +-----------+------------+                                       |
+--------------|----------------------------------------------------+
               | HTTPS (RLS) & WebSockets (WSS)
               v
+-------------------------------------------------------------------+
|                      Supabase Free-Tier Backend                   |
|                                                                   |
|  +------------------------+      +-----------------------------+  |
|  |   PostgreSQL + RLS     |      |     Supabase Realtime       |  |
|  |  - profiles            |      |  - Presence (online list)   |  |
|  |  - houses              |      |  - Broadcast (pos/rot/anim) |  |
|  |  - avatar_settings     |      +-----------------------------+  |
|  |  - wish_wall / gifts   |                                       |
|  |  - game_scores         |                                       |
|  +------------------------+                                       |
+-------------------------------------------------------------------+

Offline / Local Admin Pipeline (Never bundled into frontend):
followers_1.json --> scripts/parseFollowers.ts --> private-data/initialResidents.json
                                               --> private-data/seed_houses.sql --> Supabase DB
```

---

## 2. Final Planned Folder Structure & Module Responsibilities

```text
ChristStreet/
├── followers_1.json             # Private raw Instagram export (gitignored, read-only)
├── README.md                    # Project overview and quickstart commands
├── MASTER_PROMPT.md             # Master specification and design constraints
├── ARCHITECTURE.md              # System architecture, modules, and data flow
├── DEVELOPMENT_PLAN.md          # Phase 0–10 progress tracker
├── CHANGELOG.md                 # Chronological log of phase changes
├── .gitignore                   # Excludes private data, .env, build outputs
├── .env.example                 # Template for VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
├── package.json                 # Project dependencies & scripts (Phase 1+)
├── tsconfig.json                # Strict TypeScript compiler options (Phase 1+)
├── vite.config.ts               # Vite bundler & build configuration (Phase 1+)
├── index.html                   # App shell with mobile viewport meta tags (Phase 1+)
│
├── scripts/
│   └── parseFollowers.ts        # Local CLI: validates followers_1.json -> private-data/*
│
├── private-data/                # Gitignored local generated outputs
│   ├── initialResidents.json    # Normalized resident records with deterministic plots
│   └── seed_houses.sql          # SQL seed for profiles + houses tables
│
├── docs/
│   ├── GAME_DESIGN.md           # World layout, camera, controls, aesthetics
│   ├── DATABASE_DESIGN.md       # PostgreSQL schema, keys, and RLS rules
│   ├── MULTIPLAYER_DESIGN.md    # Presence vs Broadcast, interpolation, scaling
│   └── PERFORMANCE_GUIDE.md     # Instancing, draw calls, mobile quality tiers
│
├── supabase/
│   ├── schema.sql               # Canonical Postgres DDL + RLS policies (Phase 4)
│   └── migrations/              # Incremental SQL migrations (Phase 4+)
│
├── public/assets/               # Public static 3D models, textures, sounds (no PII)
│   ├── models/
│   ├── textures/
│   ├── animations/
│   └── sounds/
│
└── src/
    ├── main.tsx                 # React entry point
    ├── App.tsx                  # High-level screen orchestration & error boundaries
    ├── index.css                # Tailwind CSS directives & base viewport styles
    ├── types/                   # Shared TS contracts (game, supabase, multiplayer)
    ├── config/                  # World constants, quality presets, env loader
    ├── data/                    # Sample residents (Phase 1) & landmark coordinates
    ├── lib/                     # Pure utilities (plotGenerator, supabaseClient, assetLoader)
    ├── game/                    # Pure R3F / Three.js 3D scene modules
    │   ├── canvas/              # Root 3D Canvas, lighting, environment, snowfall, bounds
    │   ├── camera/              # DynamicCameraController, IsometricCamera & CameraController math
    │   ├── houses/              # Instanced houses, compounds, nameboards
    │   ├── environment/         # Plaza, Christmas tree, Santa, lamps, snowmen, props
    │   ├── characters/          # Procedural/rigged avatar, animations, name tag
    │   └── physics/             # AABB/circle collision & delta-time movement math
    ├── features/                # Domain-driven HTML + state modules
    │   ├── authentication/      # Username entry & claim verification
    │   ├── interactions/        # InteractionRegistry & proximity detector (E / tap)
    │   ├── multiplayer/         # Presence, Broadcast, remote interpolation
    │   ├── movement/            # Keyboard/touch input hooks & mobile joystick
    │   ├── discovery/           # OnlinePlayersPanel, 2D Minimap, PlayerLocator
    │   ├── avatar/              # AvatarCustomizer
    │   ├── community/           # WishWallModal, PostcardSnap
    │   └── games/               # SnowballFight, FindTheGifts, ChristmasMemory
    ├── components/              # Shared UI & HUD shell
    │   ├── hud/                 # GameHUD, InteractionPrompt, PlayerProfileCard, GameMenu
    │   └── ui/                  # LoadingScreen, WelcomeModal, Button, Modal
    └── hooks/                   # Cross-cutting hooks (e.g., useGameSettings)
```

### Dual Camera & Interaction Architecture
- **`src/game/camera/DynamicCameraController.tsx` & `CameraController.ts`:**
  - **Mode 1 (Bird's-Eye Exploration):** Default angled isometric camera with fixed rotation, world boundary clamping, and scroll/pinch zoom.
  - **Mode 2 (Third-Person Interaction):** Smoothly transitions behind and slightly above the player when entering an `autoThirdPerson` interactable's proximity zone, framing both the player and the interaction target while sweeping against `buildCameraObstacles` to avoid clipping into buildings/trees.
  - Updates `cameraBasisRef` smoothly so `WASD`/joystick movement remains intuitive across transitions without coupling camera math to `usePlayerMovement.ts`.
- **`src/features/interactions/interactionRegistry.ts` & `useInteractionDetector.ts`:**
  - Reusable registration system with configurable `interactionRadius`, `cameraDistance`, `cameraHeight`, `transitionDuration`, `priority`, `autoThirdPerson`, and `available` flags.
  - Enforces distance hysteresis (`+1.5` units) and switch cooldown (`0.65s`) to prevent rapid mode flickering.
  - Updates React UI state only when the active prompt target or camera mode changes (zero per-frame allocations or React re-renders).

---

## 3. Permanent House & Deterministic Plot Assignment Strategy

An important finding from auditing `followers_1.json` is that Instagram exports entries in **reverse chronological order** (newest follower at index `0`, spanning `2022-05-22T07:50:18Z` through `2026-12-11T12:52:23Z`). Assigning plot indices from the raw follower array order would cause existing residents' houses to shift whenever new followers join or unfollow.

To guarantee **permanent, immutable home ownership**, the following rules are strictly enforced:

1. **Deterministic, Immutable `resident_id` & `house_id`:**
   - `resident_id` is derived deterministically from a stable hash (e.g. SHA-256 mapped to UUID v4-shaped/hex ID) of `username_normalized` (`username.trim().toLowerCase()`).
   - `house_id` is derived deterministically from `resident_id` (or preserved from the persistent mapping) and never regenerated from array position.
2. **Persistent Resident-to-Plot Mapping (Never Regenerated from Array Order):**
   - `private-data/initialResidents.json` (and in Phase 4+, the `houses` table in PostgreSQL) acts as the **persistent resident-to-plot registry** (`username_normalized -> { resident_id, house_id, plot_id, plot_index, plot_x, plot_z, neighbourhood_id }`).
   - Existing residents **permanently retain** their assigned `resident_id`, `house_id`, `plot_id`, and `(plot_x, plot_z)` coordinates across all future re-runs of `scripts/parseFollowers.ts`.
3. **Append-Only Allocation to Unused Plots:**
   - When `scripts/parseFollowers.ts` runs:
     1. It first loads any existing persistent mapping (if `private-data/initialResidents.json` already exists) and locks all existing `resident_id`, `house_id`, `plot_id`, and `plot_index` assignments in place.
     2. Only **newly discovered** residents (not present in the persistent mapping) are assigned plots.
     3. New residents are sorted deterministically by `(follow_timestamp ASC, username_normalized ASC)` before allocation so even batch additions are reproducible, and each new resident is assigned strictly to the **next lowest unused `plot_index` / `plot_id`** (never reusing or overwriting an occupied plot).
     4. For the very first bootstrap run (when no persistent mapping exists yet), residents are sorted deterministically by `(follow_timestamp ASC, username_normalized ASC)`—never by raw export array order—and persisted immediately so all future runs preserve those exact assignments.
   - In Phase 4+, `private-data/seed_houses.sql` uses idempotent SQL (`ON CONFLICT (resident_id) DO NOTHING` / `ON CONFLICT (plot_id) DO NOTHING`) so database imports can never overwrite or relocate an existing resident's house.
4. **Pure Spatial Coordinate Generator (`src/lib/plotGenerator.ts`):**
   - Given a permanent `plot_index`, `plotGenerator.ts` deterministically computes `(plot_id, neighbourhood_id, plot_x, plot_z, facing_direction)` around the Central Christmas Plaza exclusion zone.
   - Because `plot_index` is stored in the persistent mapping and `plotGenerator.ts` is a pure function of `plot_index`, adding new followers only expands into higher unused plot indices and **never alters existing residents' coordinates**.
   - Guarantees zero overlap with roads, compounds, Central Plaza, and village landmarks.

---

## 4. Planned Dependency Plan (Phase 1+)

All dependencies are open-source and free:

| Package | Phase | Purpose |
|---|---|---|
| `react`, `react-dom` | Phase 1 | UI & R3F component tree |
| `vite`, `@vitejs/plugin-react` | Phase 1 | Fast dev server and production bundler |
| `typescript` | Phase 1 | Static typing across game, DB, and UI |
| `tailwindcss`, `@tailwindcss/vite` (or `postcss`/`autoprefixer`) | Phase 1 | Responsive desktop/mobile HUD & modal styling |
| `three`, `@types/three` | Phase 1 | WebGL 3D rendering engine |
| `@react-three/fiber` | Phase 1 | Declarative React renderer for Three.js |
| `@react-three/drei` | Phase 1 | Helpful R3F helpers (Text/Html/Billboard/Instancing) |
| `tsx` (devDependency) | Phase 1 | Execute `scripts/parseFollowers.ts` locally |
| `@supabase/supabase-js` | Phase 4 | Postgres client + Realtime Presence/Broadcast |

No paid APIs, no heavy physics engines (e.g., Rapier/Cannon avoided to save bundle size and CPU on mobile; lightweight 2D AABB + circle collision used instead).
