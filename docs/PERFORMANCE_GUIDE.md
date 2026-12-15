# PERFORMANCE & MOBILE OPTIMISATION GUIDE

## 1. Target Platforms
- Desktop & Laptop browsers (Chrome, Edge, Firefox, Safari)
- Android mobile browsers
- iPhone Safari & Instagram in-app browser

---

## 2. Rendering & Draw-Call Strategy
- **Instanced Rendering (`HousesInstanced.tsx`):**
  - Instead of rendering 419+ separate house meshes (`419 * ~8 meshes = 3,300+ draw calls`), group shared low-poly cottage bases, snow roofs, doors, warm windows, and fence posts into `THREE.InstancedMesh` batches with per-instance color/matrix attributes.
  - Target total scene draw calls: **< 80–120 draw calls** even with the entire village populated.
- **Geometry & Material Reuse:**
  - Share geometries and materials via module-level/memoized caches (`assetLoader.ts`), and properly dispose GPU resources on unmount.
- **Proximity Culling for Labels:**
  - Render floating house nameboards / HTML overlays only within a camera/player proximity radius (e.g. nearest 12–20 houses) so DOM nodes never choke mobile browsers.
- **Lighting & Shadows:**
  - Avoid expensive multi-pass real-time shadows on hundreds of houses.
  - Use a single directional moon light (with limited shadow frustum following the local player on High quality, or disabled/baked ground blobs on Medium/Low), hemisphere ambient fill, and emissive materials for warm windows and street lamps instead of dozens of real `PointLight`s.

---

## 3. React & Animation Loop Discipline
- **Zero Per-Frame React State:** `useFrame` updates character transforms, camera damping, and snow particles directly via `THREE.Object3D` refs and mutable state objects.
- **No Allocations in `useFrame`:** Pre-allocate reusable `THREE.Vector3`, `THREE.Quaternion`, `THREE.Matrix4`, and `THREE.Color` scratch objects outside animation loops.
- **Delta Clamping:** Clamp `delta` (`Math.min(delta, 0.05)`) so tab switches or mobile sleep/resume never cause huge movement jumps.

---

## 4. Graphics Quality Presets (`useGameSettings.ts`)

| Setting | Low (Mobile Safe) | Medium (Default) | High (Desktop) |
|---|---|---|---|
| DPR (`devicePixelRatio`) | `1` | `min(dpr, 1.5)` | `min(dpr, 2)` |
| Shadows | Off (blob shadows) | Local player only | Player + nearby plaza |
| Snowfall Particles | `250` | `600` | `1200` |
| Antialiasing | Off | On | On |
| Nameboard Radius | `16` units | `24` units | `32` units |
