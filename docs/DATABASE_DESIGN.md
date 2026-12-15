# DATABASE DESIGN (SUPABASE POSTGRESQL)

> **Security Rule:** `followers_1.json` and `private-data/` are NEVER bundled into the frontend. Database seeding happens via controlled server/admin SQL execution (`private-data/seed_houses.sql`). Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are used in the browser, backed by strict Row Level Security (RLS).

---

## 1. Planned Tables (`supabase/schema.sql` – Phase 4)

### `profiles`
Stores registered community residents.
- `id` (`uuid`, PK) — Deterministic or auth-linked resident UUID
- `username` (`text`, `UNIQUE`, `NOT NULL`) — Original Instagram display username
- `username_normalized` (`text`, `UNIQUE`, `NOT NULL`) — Lowercase trimmed lookup key
- `instagram_url` (`text`, `NOT NULL`)
- `verification_status` (`text`, `NOT NULL`, default `'unclaimed'`) — `'unclaimed' | 'verified' | 'suspended'`
- `auth_user_id` (`uuid`, `UNIQUE`, nullable, FK -> `auth.users.id`) — Linked once claimed
- `created_at` (`timestamptz`, default `now()`)

### `houses`
Stores permanent, immutable house & plot assignments (`1:1` with `profiles`). Existing assignments are never overwritten when new residents are seeded (`ON CONFLICT DO NOTHING`); new residents are only allocated to unused `plot_id` / `plot_index` slots.
- `id` (`uuid`, PK) — Permanent `house_id`
- `resident_id` (`uuid`, `UNIQUE`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `plot_index` (`integer`, `UNIQUE`, `NOT NULL`) — Persistent monotonic plot slot index
- `plot_id` (`text`, `UNIQUE`, `NOT NULL`) — e.g. `N-001`, `S-014`, `C-022`
- `neighbourhood_id` (`text`, `NOT NULL`) — `'north_street' | 'snowflake_street' | 'candy_cane_street'`
- `position_x` (`double precision`, `NOT NULL`)
- `position_z` (`double precision`, `NOT NULL`)
- `house_style` (`jsonb`, `NOT NULL`) — Deterministic variant (roof color, wall color, trim, rotation)
- `created_at` (`timestamptz`, default `now()`)

### `avatar_settings`
Stores each resident's persistent character customization (`1:1` with `profiles`).
- `id` (`uuid`, PK)
- `resident_id` (`uuid`, `UNIQUE`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `body_color` (`text`, `NOT NULL`)
- `hat_style` (`text`, `NOT NULL`)
- `scarf_color` (`text`, `NOT NULL`)
- `accessories` (`jsonb`, `NOT NULL`, default `'[]'`)
- `updated_at` (`timestamptz`, default `now()`)

### `wish_wall`
Community Christmas wishes (Phase 8).
- `id` (`uuid`, PK)
- `resident_id` (`uuid`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `message` (`text`, `NOT NULL`, check `char_length(message) <= 200`)
- `created_at` (`timestamptz`, default `now()`)

### `gifts`
Resident-to-resident virtual gifts (Phase 8).
- `id` (`uuid`, PK)
- `sender_id` (`uuid`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `receiver_id` (`uuid`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `gift_type` (`text`, `NOT NULL`)
- `created_at` (`timestamptz`, default `now()`)

### `game_scores`
Mini-game scores & leaderboards (Phase 7–8).
- `id` (`uuid`, PK)
- `resident_id` (`uuid`, `NOT NULL`, FK -> `profiles.id` ON DELETE CASCADE)
- `game_type` (`text`, `NOT NULL`)
- `score` (`integer`, `NOT NULL`, check `score >= 0`)
- `created_at` (`timestamptz`, default `now()`)

---

## 2. Row Level Security (RLS) Principles
1. **Default Deny:** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on every table.
2. **Public World Read:** Authenticated/active clients can read public village display data (`houses`, `avatar_settings`, `wish_wall`, `game_scores`, and public username/verification status from `profiles`—never private tokens or invitation codes).
3. **Owner-Only Writes:**
   - Users can update `avatar_settings` only where `resident_id` belongs to `auth.uid()`.
   - Users can insert into `wish_wall`, `gifts` (`sender_id` = owner), and `game_scores` only as their verified `resident_id`.
4. **Verification & Claim Security:**
   - Invitation/claim codes live in a separate server-only table (or RPC `SECURITY DEFINER` function checking hashed code + setting `auth_user_id`), never exposed via `SELECT` to `anon` or `authenticated`.
   - Prevents duplicate claims via `UNIQUE(resident_id)` / `verification_status = 'unclaimed'` atomic check.
5. **No High-Frequency Movement Writes:** Real-time `(x, z, rot)` updates NEVER write to PostgreSQL; they flow exclusively through Supabase Realtime Broadcast.
