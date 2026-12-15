import { generatePlotAssignment } from '../lib/plotGenerator';
import type { ResidentRecord, SampleResidentHouse } from '../types/game';

const SAMPLE_USERNAMES = [
  'rudolph_dev',
  'frosty_pixel',
  'gingerbread_ui',
  'snowflake_3d',
  'tinsel_coder',
] as const;

export const SAMPLE_RESIDENTS: SampleResidentHouse[] = SAMPLE_USERNAMES.map(
  (username, index) => ({
    residentId: `sample-resident-${index + 1}`,
    username,
    houseId: `sample-house-${index + 1}`,
    plot: generatePlotAssignment(index),
  })
);

function mapRecordToResidentHouse(r: ResidentRecord): SampleResidentHouse {
  return {
    residentId: r.resident_id,
    username: r.username,
    houseId: r.house_id,
    plot: {
      plotIndex: r.plot_index,
      plotId: r.plot_id,
      neighbourhoodId: r.neighbourhood_id,
      houseType: r.house_type,
      rowHouseRole: r.row_house_role,
      plotX: r.plot_x,
      plotZ: r.plot_z,
      facingYaw: r.facing_yaw,
      spawnX: r.spawn_x,
      spawnZ: r.spawn_z,
      houseStyle: r.house_style,
    },
  };
}

/**
 * Loads all 419 permanent follower houses when served locally via dev/preview middleware,
 * falling back cleanly to SAMPLE_RESIDENTS when private-data is absent.
 */
export async function loadVillageResidents(): Promise<SampleResidentHouse[]> {
  try {
    const res = await fetch('/__local-residents.json');
    if (!res.ok) return SAMPLE_RESIDENTS;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || data.length === 0) return SAMPLE_RESIDENTS;
    return (data as ResidentRecord[]).map(mapRecordToResidentHouse);
  } catch {
    return SAMPLE_RESIDENTS;
  }
}
