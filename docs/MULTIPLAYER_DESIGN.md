# MULTIPLAYER DESIGN (SUPABASE REALTIME)

> **Implementation Phase:** Phase 5 (after Phase 1–4 local game, instanced village, avatar system, and Supabase database are verified).

---

## 1. Responsibility Separation

Multiplayer is split into three distinct modules under `src/features/multiplayer/`:

1. **`useMultiplayerPresence.ts` (Presence)**
   - Tracks currently online residents, session IDs, join/leave events, and online player discovery.
   - **Never** used as a high-frequency movement channel.
   - Presence payload (lightweight, updated only on join or avatar change):
     ```ts
     interface PresencePlayerMeta {
       residentId: string;
       username: string;
       avatar: AvatarAppearance;
       joinedAt: number;
     }
     ```

2. **`usePlayerBroadcast.ts` (Broadcast)**
   - Emits local player transforms and transient gameplay states at ~`100–150ms` intervals (`~7–10 Hz`) only when the player moved or changed animation/emote state (delta-suppressed when idle).
   - Broadcast payload (`player_state` event):
     ```ts
     interface PlayerMoveBroadcast {
       residentId: string;
       x: number;
       y: number;
       z: number;
       rotY: number;
       anim: 'idle' | 'walk' | 'run' | 'jump' | 'wave' | 'dance' | 'sit';
       ts: number; // sender timestamp
     }
     ```
   - Never persists movement frames to PostgreSQL.

3. **`useRemotePlayers.ts` (Remote Interpolation & Lifecycle)**
   - Subscribes to Presence sync/join/leave and Broadcast `player_state` events.
   - Stores a mutable map/buffer of remote player snapshots in refs (avoiding 60fps React re-renders).
   - Smoothly interpolates (`lerp` position, shortest-angle `slerp`/lerp yaw) between recent snapshots (~120ms interpolation buffer) so remote avatars glide smoothly despite network jitter.
   - Purges stale sessions if a player disappears from Presence or stops heartbeating after timeout.

---

## 2. Channel Naming & Reconnection
- **Initial Shared World Channel:** `christ-street:world:main`
- **Rate Limits & Throttling:** Respect Supabase Free Tier message quotas by throttling movement broadcasts (`100–150ms`), skipping broadcasts while stationary, and clamping payload size.
- **Reconnection & Visibility Handling:**
  - Listen to `visibilitychange` and `pagehide`/`pageshow` (critical for iOS Safari & Instagram in-app browser).
  - Re-sync Presence state cleanly on socket reconnect and clear stale remote buffers.

---

## 3. Future Spatial Scaling Note
The single shared channel is designed for small-to-medium concurrent gatherings (e.g., 10–50 concurrent users). If concurrent load grows larger, the transport layer is abstracted behind `useMultiplayerPresence` / `usePlayerBroadcast` so neighbourhood/grid spatial channels (`christ-street:sector:<id>`) and load testing can be introduced without rewriting `PlayerAvatar.tsx` or `ChristmasWorld.tsx`. Concurrent support for all 419+ residents simultaneously will not be claimed without dedicated load testing.
