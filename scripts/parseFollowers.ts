import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { generatePlotAssignment } from '../src/lib/plotGenerator.ts';
import type { ResidentRecord } from '../src/types/game.ts';

interface RawStringEntry {
  href?: unknown;
  value?: unknown;
  timestamp?: unknown;
}

interface RawFollowerItem {
  title?: unknown;
  media_list_data?: unknown;
  string_list_data?: unknown;
}

interface ValidatedFollowerInput {
  username: string;
  usernameNormalized: string;
  instagramUrl: string;
  followTimestamp: number;
}

const ROOT_DIR = process.cwd();
const INPUT_FILE = path.join(ROOT_DIR, 'followers_1.json');
const PRIVATE_DIR = path.join(ROOT_DIR, 'private-data');
const OUTPUT_JSON = path.join(PRIVATE_DIR, 'initialResidents.json');
const OUTPUT_SQL = path.join(PRIVATE_DIR, 'seed_houses.sql');

const BOOTSTRAP_SHUFFLE_SEED = 'christ-street-open-world-419-v2';

function deterministicUuid(namespace: string, key: string): string {
  const hash = createHash('sha256').update(`${namespace}:${key}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Deterministic seeded PRNG (Mulberry32) from string seed for initial random-but-fixed house assignment.
 */
function createSeededRandom(seedText: string): () => number {
  const digest = createHash('sha256').update(seedText).digest();
  let a = digest.readUInt32LE(0);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], seedText: string): T[] {
  const arr = [...items];
  const rand = createSeededRandom(seedText);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function sqlEscape(value: string): string {
  return value.replace(/'/g, "''");
}

function isValidInstagramUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function loadExistingResidents(): Map<string, ResidentRecord> {
  const existingMap = new Map<string, ResidentRecord>();
  if (!fs.existsSync(OUTPUT_JSON)) {
    return existingMap;
  }

  try {
    const raw = fs.readFileSync(OUTPUT_JSON, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return existingMap;
    }

    for (const record of parsed) {
      if (
        record &&
        typeof record === 'object' &&
        typeof (record as ResidentRecord).username_normalized === 'string' &&
        typeof (record as ResidentRecord).plot_index === 'number' &&
        typeof (record as ResidentRecord).house_type === 'string'
      ) {
        const typed = record as ResidentRecord;
        existingMap.set(typed.username_normalized, typed);
      }
    }
  } catch (err) {
    console.warn('[parseFollowers] Warning: could not parse existing initialResidents.json:', err);
  }

  return existingMap;
}

function main(): void {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`[parseFollowers] Missing input file: ${INPUT_FILE}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(INPUT_FILE, 'utf8');
  let rawJson: unknown;

  try {
    rawJson = JSON.parse(rawText);
  } catch (err) {
    console.error('[parseFollowers] Invalid JSON syntax in followers_1.json:', err);
    process.exit(1);
  }

  if (!Array.isArray(rawJson)) {
    console.error('[parseFollowers] Expected top-level JSON array in followers_1.json.');
    process.exit(1);
  }

  const totalInputItems = rawJson.length;
  let totalStringEntries = 0;
  let invalidRecords = 0;
  let duplicateUsernames = 0;

  const uniqueInputs = new Map<string, ValidatedFollowerInput>();

  for (const rawItem of rawJson as RawFollowerItem[]) {
    if (!rawItem || typeof rawItem !== 'object' || !Array.isArray(rawItem.string_list_data)) {
      invalidRecords++;
      continue;
    }

    if (rawItem.string_list_data.length === 0) {
      invalidRecords++;
      continue;
    }

    for (const entry of rawItem.string_list_data as RawStringEntry[]) {
      totalStringEntries++;

      if (!entry || typeof entry !== 'object') {
        invalidRecords++;
        continue;
      }

      const rawUsername = typeof entry.value === 'string' ? entry.value.trim() : '';
      const rawHref = typeof entry.href === 'string' ? entry.href.trim() : '';
      const rawTimestamp = entry.timestamp;

      if (
        !rawUsername ||
        !rawHref ||
        !isValidInstagramUrl(rawHref) ||
        typeof rawTimestamp !== 'number' ||
        !Number.isFinite(rawTimestamp) ||
        rawTimestamp <= 0
      ) {
        invalidRecords++;
        continue;
      }

      const usernameNormalized = normalizeUsername(rawUsername);
      if (uniqueInputs.has(usernameNormalized)) {
        duplicateUsernames++;
        continue;
      }

      uniqueInputs.set(usernameNormalized, {
        username: rawUsername,
        usernameNormalized,
        instagramUrl: rawHref,
        followTimestamp: Math.floor(rawTimestamp),
      });
    }
  }

  // Load persistent resident-to-plot mapping so existing houses NEVER move or change IDs.
  const existingMap = loadExistingResidents();
  const occupiedPlotIndices = new Set<number>();
  const finalRecords = new Map<string, ResidentRecord>();

  for (const [usernameNorm, existing] of existingMap.entries()) {
    occupiedPlotIndices.add(existing.plot_index);
    const updatedFromInput = uniqueInputs.get(usernameNorm);
    finalRecords.set(usernameNorm, {
      ...existing,
      username: updatedFromInput ? updatedFromInput.username : existing.username,
      instagram_url: updatedFromInput ? updatedFromInput.instagramUrl : existing.instagram_url,
    });
  }

  // Identify only newly discovered residents not yet in the persistent mapping.
  let newResidents: ValidatedFollowerInput[] = [];
  for (const [usernameNorm, input] of uniqueInputs.entries()) {
    if (!finalRecords.has(usernameNorm)) {
      newResidents.push(input);
    }
  }

  // Sort deterministically first, then apply a seeded random shuffle on initial bootstrap
  // so the 419 followers are randomly spread across all 13 house styles & 4 streets—and locked permanently!
  newResidents.sort((a, b) => a.usernameNormalized.localeCompare(b.usernameNormalized));
  if (existingMap.size === 0 && newResidents.length > 1) {
    newResidents = seededShuffle(newResidents, BOOTSTRAP_SHUFFLE_SEED);
  }

  let nextCandidatePlotIndex = 0;
  const allocateNextUnusedPlotIndex = (): number => {
    while (occupiedPlotIndices.has(nextCandidatePlotIndex)) {
      nextCandidatePlotIndex++;
    }
    const chosen = nextCandidatePlotIndex;
    occupiedPlotIndices.add(chosen);
    nextCandidatePlotIndex++;
    return chosen;
  };

  for (const resident of newResidents) {
    const plotIndex = allocateNextUnusedPlotIndex();
    const plot = generatePlotAssignment(plotIndex);
    const residentId = deterministicUuid('christ-street:resident', resident.usernameNormalized);
    const houseId = deterministicUuid('christ-street:house', resident.usernameNormalized);

    finalRecords.set(resident.usernameNormalized, {
      resident_id: residentId,
      username: resident.username,
      username_normalized: resident.usernameNormalized,
      instagram_url: resident.instagramUrl,
      follow_timestamp: resident.followTimestamp,
      house_id: houseId,
      house_type: plot.houseType,
      row_house_role: plot.rowHouseRole,
      plot_index: plot.plotIndex,
      plot_id: plot.plotId,
      plot_x: plot.plotX,
      plot_z: plot.plotZ,
      facing_yaw: plot.facingYaw,
      spawn_x: plot.spawnX,
      spawn_z: plot.spawnZ,
      neighbourhood_id: plot.neighbourhoodId,
      house_style: plot.houseStyle,
    });
  }

  const orderedOutput = Array.from(finalRecords.values()).sort(
    (a, b) => a.plot_index - b.plot_index
  );

  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(orderedOutput, null, 2) + '\n', 'utf8');

  const sqlLines: string[] = [
    '-- CHRIST STREET: Idempotent resident & permanent house seed script',
    '-- Generated locally from private follower export. Do NOT commit to GitHub.',
    `-- Total unique residents: ${orderedOutput.length}`,
    'BEGIN;',
    '',
  ];

  for (const r of orderedOutput) {
    const styleWithType = {
      ...r.house_style,
      houseType: r.house_type,
      rowHouseRole: r.row_house_role,
    };
    const styleJson = sqlEscape(JSON.stringify(styleWithType));
    sqlLines.push(
      `INSERT INTO public.profiles (id, username, username_normalized, instagram_url, verification_status) ` +
        `VALUES ('${r.resident_id}', '${sqlEscape(r.username)}', '${sqlEscape(r.username_normalized)}', '${sqlEscape(r.instagram_url)}', 'unclaimed') ` +
        `ON CONFLICT (id) DO NOTHING;`
    );
    sqlLines.push(
      `INSERT INTO public.houses (id, resident_id, plot_index, plot_id, neighbourhood_id, position_x, position_z, house_style) ` +
        `VALUES ('${r.house_id}', '${r.resident_id}', ${r.plot_index}, '${sqlEscape(r.plot_id)}', '${r.neighbourhood_id}', ${r.plot_x}, ${r.plot_z}, '${styleJson}'::jsonb) ` +
        `ON CONFLICT (resident_id) DO NOTHING;`
    );
  }

  sqlLines.push('', 'COMMIT;', '');
  fs.writeFileSync(OUTPUT_SQL, sqlLines.join('\n'), 'utf8');

  console.log('=== CHRIST STREET Follower Parser Summary ===');
  console.log(`Input array items         : ${totalInputItems}`);
  console.log(`Input string_list entries : ${totalStringEntries}`);
  console.log(`Invalid / skipped entries : ${invalidRecords}`);
  console.log(`Duplicate usernames       : ${duplicateUsernames}`);
  console.log(`Preserved existing houses : ${existingMap.size}`);
  console.log(`Newly assigned houses     : ${newResidents.length}`);
  console.log(`Total unique residents    : ${orderedOutput.length}`);
  console.log(`Generated JSON            : private-data/initialResidents.json`);
  console.log(`Generated SQL             : private-data/seed_houses.sql`);
}

main();
