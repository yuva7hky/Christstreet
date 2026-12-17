# CHANGELOG

All notable changes to CHRIST STREET are documented in this file by development phase.

## [Phase 3–5 - Hosting Ready: Supabase Schema, 2-Tab Insta Login, Multiplayer & Mobile UX] - 2026-12-15
### Added
- Created `supabase/schema.sql` (`profiles`, `houses`, `avatar_settings`, private `app_invite_config`, `wish_wall`, `gifts`, `game_scores`, RLS policies, and `register_new_follower` / `save_resident_outfit` RPCs) and `src/lib/supabaseClient.ts`.
- Built 2-tab Instagram authentication (`src/features/authentication/UsernameEntry.tsx` & `src/lib/residentService.ts`): Existing Follower login by Instagram ID, and New Follower registration using Instagram ID + DM invite code (default `CHRIST2026`) that automatically allocates a permanent unused plot.
- Persisted character outfits per resident (`localStorage` + Supabase `avatar_settings`): randomized only on a resident's very first visit, and permanently restored after customizing.
- Added Supabase Realtime multiplayer (`useMultiplayerPresence.ts`, `usePlayerBroadcast.ts`, `useRemotePlayers.ts`, `RemotePlayersLayer.tsx`) and live `Online: X / Total` HUD counter.
- Registered the logged-in resident's own house in `InteractionRegistry` so approaching home transitions smoothly into 3rd-person view.
- Upgraded mobile fullscreen (`requestMobileLandscapeFullscreen`) in `src/App.tsx` to lock `screen.orientation.lock('landscape')` when supported and show a `Landscape Gaming Mode` rotate/switch prompt on portrait mobile screens.
- Added top-left GTA-style circular radar Minimap (`src/features/discovery/Minimap.tsx`) next to `PlayerProfileCard`, showing a rotating player directional arrow, roads, nearby houses, remote online players, own home marker, and proximity-scaled / edge-clamped GTA landmark symbols (`PLAZA`, `SANTA`, `SLEIGH`, `CAFE`, `GIFTS`, `RINK`).

### Fixed
- **Handcrafted Wooden Christmas Board UI Theme (Zero Mobile Overhead):**
  - Restyled `UsernameEntry.tsx`, `Modal.tsx`, `Button.tsx`, `GameMenu.tsx`, `AvatarCustomizer.tsx`, `WelcomeModal.tsx`, `InteractionPrompt.tsx`, `LoadingScreen.tsx`, and the mobile `Landscape Gaming Mode` panel in `App.tsx` using pure CSS wooden planks (`cs-wood-board`), snow roof caps, warm cream inputs (`cs-cream-input`), candy-cane red buttons (`cs-candy-btn`), and festive lantern/crest accents without heavy images or blur passes.
- **Top-Right Door Exit Button & Left-Corner Overhead Chat Bubbles:**
  - Added a compact top-right Door Exit icon button in `GameHUD.tsx` right beside the `Online` counter to return straight to the login modal anytime.
  - Added a left-corner `💬` message button below the minimap in `GameHUD.tsx` that opens a quick text input and displays a floating speech bubble right above the player's `@username` name card (`PlayerNameTag.tsx`) for `7` seconds, synced live across multiplayer via `player_chat` broadcast (`usePlayerBroadcast.ts`, `useRemotePlayers.ts`, `RemotePlayersLayer.tsx`).
- **Handlebar Grip Fix & Multiplayer Pillion Back-Seat Riding Together:**
  - Updated `AvatarModel.tsx` and `bikes.ts` (`riderOffsetZ`) so bike/motorcycle/snowmobile drivers shift forward onto the saddle with arms reaching narrowly forward (`upperArm` / `lowerArm` / `chest` + seated astride leg bones) right onto the handlebars — synced across both local player and `RemotePlayersLayer.tsx` (with clean rest-quaternion restoration on dismount).
  - Added multiplayer pillion riding (`useBikeSystem.ts`, `multiplayerTypes.ts`, `usePlayerBroadcast.ts`, `useRemotePlayers.ts`, `RemotePlayersLayer.tsx`, `GameHUD.tsx`, `App.tsx`): approaching another online player on a bike/snowmobile shows **Sit Behind @username** (and pressing `Sit` / `E` / tap attaches cleanly behind them in a seated passenger posture synced at 60 FPS, with **Exit Ride** to dismount).
- **Mid-Quality GLB Color Recovery, Free-Fire Controls Layout & Top-Left Corner HUD:**
  - Rebuilt all `64` production `.glb` assets from originals (`215.17 MB → 48.68 MB`) using `1024px` WebP `baseColor` textures and lossless PNG PBR maps (`normal` / `metallicRoughness`) + clamped `std.metalness <= 0.15` in `assetLoader.ts` and warmer `WorldLighting.tsx`, restoring rich warm gingerbread house colors and full original character fidelity.
  - Enlarged `HouseNameboard.tsx` to `2.68×0.88` with crisp `512×160` high-contrast `@username` + `plotId` text and tuned mobile default `low` preset (`dpr: 1.15`, `houseRadius: 36`, `nameboardRadius: 32`, `nameboardLimit: 12`).
  - Added Free Fire Auto-Run toggle (`toggleAutoRun` / `stopAutoRun` in `usePlayerMovement.ts` & `MobileJoystick.tsx`) above-left of the joystick — runs continuously in the camera's facing direction (turning live with camera swipe) and cancels immediately when tapping Run again or touching the joystick; moved `Jump`, `Dance`, and `Wave` to an ergonomic right-side Free Fire arc.
  - Elevated and enlarged `MobileBikeControls.tsx` (`bottom-10`, `h-16`) for easier thumb reach while riding vehicles.
  - Moved the compact circular Radar `Minimap.tsx` (`74px` mobile / `96px` desktop) directly into the top-left corner beside a shrunk `PlayerProfileCard.tsx` (`Outfit`, `Home`, `Plaza`) so gameplay view remains unobstructed.
- **Visual Polish, Camera Behavior, Bike Handlebar Pose & Responsive Mobile Modals:**
  - Fixed missing compound perimeter walls in `Low` quality mode (`HousesInstanced.tsx` independent `wallRef`/`wallSnowRef` matrix uploads), upgraded `HouseNameboard.tsx` cached canvases to sharp `512×144` (`anisotropy: 4`), and raised mobile Low defaults (`dpr: 1`, `houseRadius: 34`, `nameboardRadius: 28`, `nameboardLimit: 10`).
  - Kept Bird's-Eye + 360° Free-Look camera active when approaching objects/buildings in `CameraController.ts`, reserving automatic 3rd-Person Chase Camera exclusively for riding bikes/vehicles.
  - Added handlebar grip & riding posture (`upperArm.L/R`, `lowerArm.L/R`, `chest` bone pose) in `AvatarModel.tsx` when mounted on bikes/scooters/motorcycle/snowmobile.
  - Made `Modal.tsx` viewport-safe (`max-h-[calc(100dvh-1.25rem)]` with pinned header & scrollable body) so `GameMenu.tsx` and `AvatarCustomizer.tsx` fit cleanly on landscape mobile screens, and upgraded `AvatarCustomizer.tsx` with a live rotating 3D character preview on the left and outfit selector on the right.
- **Free Fire / BGMI 360° Touch-Swipe Camera & Ultra-Light Mobile Pipeline (`24.32 MB` Total Assets):**
  - Added `yawOffset` + clamped `pitchOffset` 360° camera orbit in `CameraController.ts` and `DynamicCameraController.tsx` using `targetTouches` (supports simultaneous left-thumb joystick movement + right-thumb camera swipe, 2-finger pinch zoom, and desktop mouse drag).
  - Stripped oversized multi-MB normal/ORM textures on `gingerbread-house-v1-lod0.glb` (`6.60 -> 2.51 MB`), `nutcracker.glb` (`1.65 -> 0.32 MB`), and `reindeer.glb` (`1.56 -> 0.64 MB`), bringing total compressed assets to **24.32 MB** (88.7% reduction).
  - Replaced Troika `<Text>` nameboards in `HouseNameboard.tsx` with cached `256×72` `CanvasTexture` signboards (eliminating walking glyph/shader stalls), added `ProximityZone.tsx` landmark culling to `ChristmasPlaza.tsx` and `Decorations.tsx`, added 2-slot staggered GLB load queueing in `assetLoader.ts`, tuned `low` preset (`dpr: 0.9`, `houseRadius: 24`, `nameboardLimit: 6`, `snowCount: 110`), and removed mobile CSS `backdrop-blur-md` passes.
- **Ultra-Smooth Mobile Performance & 86% 3D Asset Compression:**
  - Compressed all `64` production `.glb` models in `public/assets/models/` from **215.17 MB down to ~30.1 MB** (`WebP` textures resized to `256px–512px`, polygon simplification via `MeshoptSimplifier` reducing `800k`-tri models like `mammoth.glb`, `realistic-gingerbread-house.glb`, and `mushroom-house.glb` to `9k–12k` tris, plus `Meshopt` quantization/reordering) while keeping all skeletal rigs & animations intact.
  - Defaulted touch/mobile devices to the tuned `low` preset (`dpr: 1`, `shadows: false`, `antialias: false`, `farClip: 125`, `houseRadius: 34`, `npcRenderRadius: 44`) in `src/config/gameConfig.ts`.
  - Added proximity-gated GLB loading & animation culling in `RoamingNPCs.tsx`, `NatureWilderness.tsx` (16 wild reindeer + 8 mammoths), `StreetBikes.tsx` (32 parked bikes), and `HousesInstanced.tsx`, removed redundant `castShadow` on thousands of instanced walls/pillars/proxies/trees/lamps, and eliminated per-render `InstancedMesh` matrix re-uploads in `RoadNetwork.tsx`, `StreetLamps.tsx`, and `NatureWilderness.tsx`.
- Fixed `Modal.tsx` touch/click blocking inside `GameHUD` (`pointer-events-auto` + backdrop/Escape closing) so Village Menu and all modals can be interacted with and closed reliably.
- Smoothed bike turning rate (`1.45` rad/s mobile, `4.2` lerp PC) with corner speed moderation (`0.72`–`0.74`) and increased UI message contrast.

## [Phase 2 - Wilderness Density, Walking Mammoths, 3rd-Person Bike Chase & Sidewalk NPCs] - 2026-12-15
### Added
- Automatically transitions to **Mode 2 Third-Person Chase Camera** when riding any street bike (`CameraController.ts`, `DynamicCameraController.tsx`, `GameHUD.tsx`).
- Added dedicated mobile bike steering controls (`MobileBikeControls.tsx` with Left / Right and Forward / Backward touch buttons) while preserving normal desktop `WASD`/Arrow controls.
- Expanded `NatureWilderness.tsx` to scatter ~448 instanced nature models (`snowy-pine-tree`, `apple-tree`, `baobab-tree`, `christmas-tree`, `tree-stump`) across all empty open snow spaces plus 12 roaming wild `reindeer` and 8 walking `mammoth` models across 8 outer meadows (strictly off roads & houses).
- Expanded `RoamingNPCs.tsx` to 30 NPCs patrolling house-street sidewalk platforms across all 4 residential neighbourhoods and expanded `SIDEWALK_BIKE_SPOTS` (`src/data/bikes.ts`) to 32 random sidewalk spots across all streets.

## [Phase 2 - World Polish, Ice Rink, Nature Wilderness & Street Bikes] - 2026-12-15
### Added
- Replaced Central Plaza tree with real 3D `nature/christmas-tree.glb` (`ChristmasTree.tsx`).
- Replaced Mini-game Arena with real 3D `ice-skating-rink.glb` (`IceSkatingRink.tsx`) with smooth ice-skating glide physics (`ground.ts`, `movement.ts`).
- Added `NatureWilderness.tsx` populating outer snow meadows (strictly off roads & houses) with instanced `snowy-pine-tree`, `apple-tree`, `baobab-tree`, `tree-stump`, and meadow-confined roaming `reindeer` & `mammoth`.
- Added street sidewalk vehicles (`src/data/bikes.ts`, `useBikeSystem.ts`, `StreetBikes.tsx`) with random spawning of all 6 `Assets/Bikes/*.glb` models, `E`/tap ride & dismount, automatic origin respawn after riding away, and automatic vanish after abandoning a parked vehicle.

### Changed & Fixed
- Updated `WorldBounds.tsx` outer perimeter walls to brown timber with white snow caps matching compound walls.
- Moved `village-well.glb` placements strictly off roads onto open snow corners.
- Unified Santa's Workshop, Reindeer Stable, Sleigh, 4 harnessed Reindeer with reins, and both idle Santas inside one low-walled (`1.1m`) compound off all roads.
- Added `getGroundSurfaceAt(x, z)` surface elevation tracking (`0.21` asphalt, `0.35` sidewalk platform, `0.22` ice rink, `0.02` snow) so player and 20 sidewalk/road-roaming NPCs never sink into roads or curbs.

### Fixed
- Fixed `RoadNetwork.tsx` orientation (`rotY = 0` for East–West, `rotY = Math.PI / 2` for North–South matching `road-segment-straight.glb`'s native X-axis alignment), filled road spans seamlessly, and raised intersection slabs to sit flush with the road surface.
- Fixed `HousesInstanced.tsx` GPU `InstancedMesh` buffer remounting (`key` by `count`) and `frustumCulled={false}` so all 419 snow-capped compound walls, red gate pillars, and nameboard posts render reliably.
- Fitted `row-houses.glb` across 3 adjacent plots (`exactFootprintX: 29.0`, `exactFootprintZ: 6.2`).

## [Phase 2 - Open World 419 Houses, 13 GLB Styles, Road Network & GTA NPCs] - 2026-12-15
### Added
- Cataloged all 13 unique 3D house GLB styles (`src/data/houseCatalog.ts`, including 3-home `row-houses.glb` triplets, `igloo.glb`, `gingerbread-house-v1-lod0.glb`, and all `Assets/Houses/*.glb`).
- Expanded `src/lib/plotGenerator.ts` into 4 themed open-world streets (`christmas_village_street`, `gingerbread_lane`, `elf_mushroom_street`, `frost_crescent`) with zero overlap across 450+ plots.
- Updated `scripts/parseFollowers.ts` with seeded random initial house mapping across all 419 followers (locked permanently once generated) and added dev-only `/__local-residents.json` middleware in `vite.config.ts` so private follower data stays out of Git and production bundles.
- Upgraded `HousesInstanced.tsx` with GPU-instanced compound walls, gates, yard snow pads, nameboard posts, far house proxies, nearby real 3D GLB house rendering, and proximity `@username` nameboards.
- Built `RoadNetwork.tsx` (instanced `road-segment-straight.glb` + cobblestone intersections) and `StreetLamps.tsx` (instanced `candy-cane-lamp-post.glb` & `christmas-lamp-post.glb`).
- Built high-walled Santa's Workshop compound (`ChristmasPlaza.tsx` + `Decorations.tsx`) with `santa-claus-workshop-rigged`, `present-sorting-chute`, `toy-conveyor-belt`, and gift stacks, plus Reindeer Stable (`reindeer-stable`, `reindeer-feed-trough`, `sleigh`, idle `reindeer`, and `santa-claus-rigged`) and 3 `village-well` corners.
- Added `RoamingNPCs.tsx` with 12 GTA-style patrolling NPCs (9 cozy villagers, 2 rigged elves, 1 rigged troll) walking along street waypoints and pausing in idle poses.
- Added Resident House Finder (`@username` / plot search) in `GameMenu.tsx`.

## [Phase 1 - Real 3D GLB Models, Outfit Customizer & Shader Snowfall] - 2026-12-15
### Added
- Integrated real 3D GLB assets into `public/assets/models/` with local Meshopt + KTX2/Basis decoding in `src/lib/assetLoader.ts` (`public/basis/`).
- Replaced primitive avatar with 8 real rigged GLB character outfits (`src/data/characterOutfits.ts`, `AvatarModel.tsx`, `AvatarAnimations.ts`) supporting skeletal `idle`, `walk`, `run`, `wave`, and `jump` animations.
- Added random initial outfit spawning and interactive `src/features/avatar/AvatarCustomizer.tsx` panel accessible via the HUD.
- Replaced geometric Santa Claus, Snowman, and Gift Boxes with real 3D GLB models (`SantaClaus.tsx` idle outside Santa's Workshop, `Snowman.tsx`, `Decorations.tsx` with `sleigh.glb`, `sack-of-presents.glb`, `gift-*.glb`) and added idle 3D `Reindeer.tsx` and `NutcrackerNPC.tsx` models.
- Upgraded `Snowfall.tsx` to a GPU `ShaderMaterial` particle system with soft radial snowflakes, swirling wind drift, twinkle, and zero per-frame CPU particle updates.

## [Phase 1 - Dual Camera Update] - 2026-12-14
### Added
- Implemented Dynamic Dual Camera System (`src/game/camera/DynamicCameraController.tsx`, `src/game/camera/CameraController.ts`) supporting smooth automatic transitions between **Mode 1 (Bird's-Eye Exploration)** and **Mode 2 (Third-Person Interaction)**.
- Implemented reusable interaction registration and proximity selection (`src/features/interactions/interactionRegistry.ts`, `src/features/interactions/useInteractionDetector.ts`, `src/data/interactables.ts`) with distance hysteresis, priority, availability fallback, and mode-switch cooldown.
- Added third-person camera obstruction avoidance (`buildCameraObstacles` + `resolveCameraObstructions`) to prevent clipping into houses, landmarks, and trees.
- Added `SantaClaus.tsx` outside Santa's Workshop and `InteractionPrompt.tsx` (`Press E` / mobile tap button + contextual `InteractionModal`).
- Updated `movement.ts` and `usePlayerMovement.ts` to read `cameraBasisRef` for smooth movement across Mode 1 and Mode 2 transitions.

## [Phase 1] - 2026-12-14
### Added
- Initialized React 19 + Vite 6 + TypeScript 5.8 + Tailwind CSS v4 + Three.js + `@react-three/fiber` v9 + `@react-three/drei` v10.
- Implemented `scripts/parseFollowers.ts` with persistent resident-to-plot mapping and generated gitignored `private-data/initialResidents.json` and `private-data/seed_houses.sql` (`419` unique residents; rerunning preserves all `419` existing houses).
- Implemented deterministic `src/lib/plotGenerator.ts` supporting `north_street`, `snowflake_street`, and `candy_cane_street` around Central Christmas Plaza and the South Public District.
- Built 3D Christmas village scene: `ChristmasPlaza.tsx` (Central Plaza, Giant Christmas Tree, Santa's Workshop, Christmas Cafe, Snowman Park, Gift Collection Zone, Mini-game Arena, connected roads), `StreetLamps.tsx`, `Decorations.tsx`, `Snowman.tsx`, `Snowfall.tsx`, `WorldLighting.tsx`, `WorldEnvironment.tsx`, and `WorldBounds.tsx`.
- Built 5 sample houses (`src/data/sampleResidents.ts`) with fenced compounds, open front gates, pathways, glowing windows, and `@username` nameboards (`HousesInstanced.tsx`, `HouseCompound.tsx`, `HouseModel.tsx`, `HouseNameboard.tsx`).
- Built controllable low-poly player avatar (`PlayerAvatar.tsx`, `AvatarModel.tsx`, `AvatarAnimations.tsx`, `PlayerNameTag.tsx`), 2D collision + delta-time movement physics (`collision.ts`, `movement.ts`), bounded `IsometricCamera.tsx` / `CameraController.ts`, desktop WASD/Arrow/Space controls (`DesktopControls.ts`), and touch `MobileJoystick.tsx`.
- Built HUD & UI shell (`GameHUD.tsx`, `PlayerProfileCard.tsx`, `GameMenu.tsx`, `WelcomeModal.tsx`, `LoadingScreen.tsx`, `Button.tsx`, `Modal.tsx`) with quality presets (`low`/`medium`/`high`).

## [Phase 0] - 2026-12-14
### Added
- Audited existing project directory and validated `followers_1.json` structure (`419` unique valid records, `0` duplicates, `0` invalid records; timestamp range `2022-05-22T07:50:18Z` to `2026-12-11T12:52:23Z`).
- Verified local toolchain (`Node v22.21.0`, `npm 10.9.4`, `Git 2.51.1`).
- Created `.gitignore` protecting `followers_1.json`, `private-data/`, and `.env*` files.
- Created `.env.example` template for Supabase public client configuration.
- Created core project documentation: `README.md`, `MASTER_PROMPT.md`, `ARCHITECTURE.md`, `DEVELOPMENT_PLAN.md`, `CHANGELOG.md`.
- Created technical design documentation in `docs/`: `GAME_DESIGN.md`, `DATABASE_DESIGN.md`, `MULTIPLAYER_DESIGN.md`, and `PERFORMANCE_GUIDE.md`.

### Changed
- Strengthened permanent house assignment architecture in `ARCHITECTURE.md` and `docs/DATABASE_DESIGN.md` to enforce a persistent resident-to-plot mapping where existing `resident_id`, `house_id`, `plot_id`, and coordinates are never regenerated from follower array order and new residents are only allocated to unused plots.
