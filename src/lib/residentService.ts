import { getRandomCharacterOutfit } from '../data/characterOutfits';
import { loadVillageResidents, SAMPLE_RESIDENTS } from '../data/sampleResidents';
import type {
  HouseStyle,
  HouseTypeId,
  NeighbourhoodId,
  RowHouseRole,
  SampleResidentHouse,
} from '../types/game';
import { generatePlotAssignment } from './plotGenerator';
import { getSupabaseClient } from './supabaseClient';

const OUTFIT_STORAGE_PREFIX = 'christstreet_outfit_v1_';
const LAST_USER_STORAGE_KEY = 'christstreet_last_username_v1';
const LOCAL_DEV_INVITE_CODE = 'CHRIST2026';

export interface LoginResult {
  ok: boolean;
  error?: string;
  resident?: SampleResidentHouse;
  initialOutfitId?: string;
  isNewHouse?: boolean;
}

export function normalizeInstaUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidInstaUsername(normalized: string): boolean {
  return /^[a-z0-9._]{2,30}$/.test(normalized);
}

export function getSavedLastUsername(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(LAST_USER_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastUsername(username: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_USER_STORAGE_KEY, normalizeInstaUsername(username));
  } catch {
    // ignore storage errors
  }
}

function getLocalStoredOutfit(usernameNorm: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${OUTFIT_STORAGE_PREFIX}${usernameNorm}`);
  } catch {
    return null;
  }
}

function setLocalStoredOutfit(usernameNorm: string, outfitId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${OUTFIT_STORAGE_PREFIX}${usernameNorm}`, outfitId);
  } catch {
    // ignore storage errors
  }
}

interface SupabaseHouseRow {
  id: string;
  resident_id: string;
  plot_index: number;
  plot_id: string;
  neighbourhood_id: NeighbourhoodId;
  position_x: number;
  position_z: number;
  house_style: HouseStyle & {
    houseType?: HouseTypeId;
    rowHouseRole?: RowHouseRole;
  };
  profiles: {
    id: string;
    username: string;
    username_normalized: string;
  } | null;
}

function mapSupabaseHouseRow(row: SupabaseHouseRow): SampleResidentHouse {
  const fallbackPlot = generatePlotAssignment(row.plot_index);
  const facingYaw = fallbackPlot.facingYaw;
  const spawnOffset = 3.0;

  return {
    residentId: row.resident_id,
    username: row.profiles?.username ?? `resident_${row.plot_index}`,
    houseId: row.id,
    plot: {
      plotIndex: row.plot_index,
      plotId: row.plot_id,
      neighbourhoodId: row.neighbourhood_id,
      houseType: row.house_style?.houseType ?? fallbackPlot.houseType,
      rowHouseRole: row.house_style?.rowHouseRole ?? fallbackPlot.rowHouseRole,
      plotX: row.position_x,
      plotZ: row.position_z,
      facingYaw,
      spawnX: row.position_x + Math.sin(facingYaw) * spawnOffset,
      spawnZ: row.position_z + Math.cos(facingYaw) * spawnOffset,
      houseStyle: row.house_style ?? fallbackPlot.houseStyle,
    },
  };
}

/**
 * Loads all permanent resident houses from Supabase when configured,
 * or falls back to local dev middleware / sample residents when offline.
 */
export async function fetchAllVillageHouses(): Promise<SampleResidentHouse[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return loadVillageResidents();
  }

  try {
    const { data, error } = await supabase
      .from('houses')
      .select(
        'id, resident_id, plot_index, plot_id, neighbourhood_id, position_x, position_z, house_style, profiles(id, username, username_normalized)'
      )
      .order('plot_index', { ascending: true })
      .limit(2000);

    if (error || !data || data.length === 0) {
      if (error) console.warn('[residentService] Supabase houses query warning:', error.message);
      return loadVillageResidents();
    }

    return (data as unknown as SupabaseHouseRow[]).map(mapSupabaseHouseRow);
  } catch (err) {
    console.warn('[residentService] Falling back to local residents:', err);
    return loadVillageResidents();
  }
}

export async function saveResidentOutfit(
  residentId: string,
  username: string,
  outfitId: string
): Promise<void> {
  const norm = normalizeInstaUsername(username);
  if (norm) {
    setLocalStoredOutfit(norm, outfitId);
  }

  const supabase = getSupabaseClient();
  if (!supabase) return;

  try {
    await supabase.rpc('save_resident_outfit', {
      p_resident_id: residentId,
      p_outfit_id: outfitId,
    });
  } catch (err) {
    console.warn('[residentService] Outfit sync failed:', err);
  }
}

async function resolvePersistentOutfit(
  residentId: string,
  username: string
): Promise<string> {
  const norm = normalizeInstaUsername(username);
  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      const { data } = await supabase
        .from('avatar_settings')
        .select('outfit_id')
        .eq('resident_id', residentId)
        .maybeSingle();

      if (data?.outfit_id) {
        setLocalStoredOutfit(norm, data.outfit_id);
        return data.outfit_id;
      }
    } catch {
      // fall through to local check
    }
  }

  const localSaved = getLocalStoredOutfit(norm);
  if (localSaved) {
    return localSaved;
  }

  // First visit ever: assign random outfit and save permanently
  const randomOutfitId = getRandomCharacterOutfit().id;
  await saveResidentOutfit(residentId, username, randomOutfitId);
  return randomOutfitId;
}

/**
 * Tab 1 Login: Existing follower enters their Instagram ID.
 */
export async function loginExistingFollower(
  rawUsername: string,
  loadedHouses: SampleResidentHouse[]
): Promise<LoginResult> {
  const norm = normalizeInstaUsername(rawUsername);
  if (!isValidInstaUsername(norm)) {
    return {
      ok: false,
      error: 'Please enter a valid Instagram ID (without spaces).',
    };
  }

  // 1. Check loaded houses first
  let match = loadedHouses.find(
    (h) => normalizeInstaUsername(h.username) === norm
  );

  // 2. If Supabase is configured and not in memory yet, query Supabase directly
  const supabase = getSupabaseClient();
  if (!match && supabase) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, username, username_normalized')
      .eq('username_normalized', norm)
      .maybeSingle();

    if (profile) {
      const { data: houseRow } = await supabase
        .from('houses')
        .select(
          'id, resident_id, plot_index, plot_id, neighbourhood_id, position_x, position_z, house_style'
        )
        .eq('resident_id', profile.id)
        .maybeSingle();

      if (houseRow) {
        match = mapSupabaseHouseRow({
          ...(houseRow as unknown as Omit<SupabaseHouseRow, 'profiles'>),
          profiles: profile,
        });
      }
    }
  }

  if (!match) {
    return {
      ok: false,
      error:
        'Instagram ID not found in existing residents. If you are a new follower, tap "New Follower" and enter your invite code!',
    };
  }

  saveLastUsername(match.username);
  const initialOutfitId = await resolvePersistentOutfit(match.residentId, match.username);
  return {
    ok: true,
    resident: match,
    initialOutfitId,
    isNewHouse: false,
  };
}

/**
 * Tab 2 Registration: New follower enters Instagram ID + DM Invite Code.
 * Automatically assigns a permanent unused house slot (and next time they log in via Tab 1).
 */
export async function registerNewFollowerWithCode(
  rawUsername: string,
  inviteCode: string,
  loadedHouses: SampleResidentHouse[]
): Promise<LoginResult> {
  const cleanUser = rawUsername.trim().replace(/^@+/, '');
  const norm = normalizeInstaUsername(cleanUser);

  if (!isValidInstaUsername(norm)) {
    return {
      ok: false,
      error: 'Enter a valid Instagram ID (letters, numbers, . or _).',
    };
  }

  const cleanCode = inviteCode.trim();
  if (!cleanCode) {
    return {
      ok: false,
      error: 'Please enter the invite code from Instagram DM.',
    };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('register_new_follower', {
      p_username: cleanUser,
      p_invite_code: cleanCode,
    });

    if (error) {
      return {
        ok: false,
        error: error.message || 'Could not register right now. Please try again.',
      };
    }

    const payload = data as {
      ok: boolean;
      error?: string;
      already_exists?: boolean;
      resident?: {
        resident_id: string;
        username: string;
        house_id: string;
        plot_index: number;
        plot_id: string;
        neighbourhood_id: NeighbourhoodId;
        position_x: number;
        position_z: number;
        house_style: HouseStyle & {
          houseType?: HouseTypeId;
          rowHouseRole?: RowHouseRole;
        };
      };
    };

    if (!payload?.ok || !payload.resident) {
      return {
        ok: false,
        error: payload?.error ?? 'Invalid invite code.',
      };
    }

    const r = payload.resident;
    const residentHouse = mapSupabaseHouseRow({
      id: r.house_id,
      resident_id: r.resident_id,
      plot_index: r.plot_index,
      plot_id: r.plot_id,
      neighbourhood_id: r.neighbourhood_id,
      position_x: r.position_x,
      position_z: r.position_z,
      house_style: r.house_style,
      profiles: {
        id: r.resident_id,
        username: r.username,
        username_normalized: norm,
      },
    });

    saveLastUsername(r.username);
    const initialOutfitId = await resolvePersistentOutfit(r.resident_id, r.username);
    return {
      ok: true,
      resident: residentHouse,
      initialOutfitId,
      isNewHouse: !payload.already_exists,
    };
  }

  // Offline local prototype fallback
  if (cleanCode.toUpperCase() !== LOCAL_DEV_INVITE_CODE) {
    return {
      ok: false,
      error: 'Invalid invite code. Comment "christstreet" on Instagram and DM for the code!',
    };
  }

  const existing = loadedHouses.find(
    (h) => normalizeInstaUsername(h.username) === norm
  );
  if (existing) {
    saveLastUsername(existing.username);
    const initialOutfitId = await resolvePersistentOutfit(
      existing.residentId,
      existing.username
    );
    return { ok: true, resident: existing, initialOutfitId, isNewHouse: false };
  }

  const maxIdx = loadedHouses.reduce(
    (max, h) => Math.max(max, h.plot.plotIndex),
    -1
  );
  const nextPlot = generatePlotAssignment(maxIdx + 1);
  const newHouse: SampleResidentHouse = {
    residentId: `local-new-${norm}`,
    username: cleanUser,
    houseId: `local-house-${norm}`,
    plot: nextPlot,
  };

  saveLastUsername(cleanUser);
  const initialOutfitId = await resolvePersistentOutfit(
    newHouse.residentId,
    newHouse.username
  );
  return { ok: true, resident: newHouse, initialOutfitId, isNewHouse: true };
}

export function getDefaultFallbackResident(): SampleResidentHouse {
  return SAMPLE_RESIDENTS[0];
}
