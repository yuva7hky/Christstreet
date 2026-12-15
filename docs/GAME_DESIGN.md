# GAME DESIGN SPECIFICATION

## 1. Core Concept
**ONE WORLD. ONE CHRISTMAS STREET. EVERYONE HAS A HOME.**

Every registered Instagram follower owns a permanent cottage and fenced front compound in one shared low-poly 3D Christmas village. Only online players render as active avatars, keeping networking lightweight while ensuring the town always feels alive.

---

## 2. Visual & Aesthetic Direction
- **Art Style:** Cute, cozy, low-poly 3D winter village (inspired by stylized miniature winter towns).
- **Atmosphere:** Magical nighttime winter ambience with warm golden window & lamp glow, subtle snowfall, and crisp snow-covered rooftops and roads.
- **Colour Palette:**
  - Christmas Red (`#C62828` / `#D32F2F`)
  - Forest Green (`#1B5E20` / `#2E7D32`)
  - Snow White (`#F4F8FB` / `#FFFFFF`)
  - Warm Golden Yellow (`#FFD54F` / `#FFB300`)
  - Night Sky Deep Navy (`#0B162C` / `#132347`)
  - Soft Pastel Accents (mint, sky blue, warm peach for cottage variations)

---

## 3. World Layout & Landmarks
The village is centered on the **Central Christmas Plaza**, ensuring players naturally converge in one social hub even when only 10–15 players are online.

### Key Locations
1. **Central Christmas Plaza** `(0, 0)` — Giant illuminated Christmas tree, benches, festive arches, gathering circle.
2. **North Street** — Northern residential avenue north of the plaza.
3. **Snowflake Street** — Western residential avenue & park connector.
4. **Candy Cane Street** — Eastern residential avenue lined with candy-cane lamps.
5. **Santa's Workshop** — Landmark building near the plaza perimeter.
6. **Christmas Cafe** — Cozy outdoor seating & warm lights near the plaza.
7. **Snowman Park** — Open snow field with snowmen and winter props.
8. **Gift Collection Zone** — Designated area for gift pickups / seasonal events.
9. **Mini-game Arena** — Open courtyard for Snowball Fight and seasonal mini-games.

### Street & Plot Design Rules
- Compact residential blocks with walkable streets (`6–8` world units wide) connecting directly to the Central Plaza.
- Each house compound has: house body, snow-capped roof, chimney, warm glowing windows, low wooden/candy fence, open front gate, front pathway, small yard/garden, festive lights, username nameboard, and an exterior spawn marker inside the compound.
- No house interiors in the MVP; all social gameplay happens outdoors.

---

## 4. Camera System (`IsometricCamera`)
- **Perspective:** Angled overhead isometric-style 3D perspective (e.g., ~40°–45° pitch, 45° azimuth).
- **Follow:** Smooth exponential damping (`lerp`) toward the local player's position (or temporarily toward a located player / plaza when "Meet Everyone" is clicked, with a clean return-to-player toggle).
- **Zoom:** Scroll wheel / pinch-to-zoom clamped between `minZoom` and `maxZoom`.
- **Bounds & Visibility:** Clamped to world boundaries; camera angle and distance calibrated so foreground cottages do not obscure the active character and nearby streets remain visible.

---

## 5. Movement & Controls
- **Desktop:** `W/A/S/D` or `Arrow Keys` for 8-directional camera-relative movement, `Shift` (optional run), `Space` (jump), `1–3` / UI buttons for emotes (wave, dance, sit).
- **Mobile:** On-screen virtual thumbstick (bottom-left) + touch action buttons (jump / emote) on bottom-right; responsive to portrait and landscape orientations.
- **Physics Rules:**
  - Frame-rate independent (`delta`-time) velocity with smooth acceleration/deceleration.
  - Diagonal input normalized to prevent faster diagonal movement.
  - Lightweight 2D circle-vs-AABB collision against house walls, closed compound fences (leaving front gates open), plaza tree, and landmark structures.
  - High-frequency position/rotation updates stored in mutable refs rather than React state.
