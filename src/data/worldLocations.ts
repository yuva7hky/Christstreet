import type { ColliderBox, ColliderCircle, WorldLocation } from '../types/game';

export const WORLD_LOCATIONS: WorldLocation[] = [
  {
    id: 'central_plaza',
    name: 'Central Christmas Plaza',
    description: 'The glowing heart of Christ Street with the giant Christmas tree.',
    x: 0,
    z: 0,
    kind: 'plaza',
  },
  {
    id: 'christmas_village_street',
    name: 'Christmas Village Ave',
    description: 'Cozy snowy cottages & village homes north of the plaza.',
    x: 0,
    z: -40,
    kind: 'neighbourhood',
  },
  {
    id: 'gingerbread_lane',
    name: 'Gingerbread & Rowhouse Lane',
    description: 'Candy cane lamps, gingerbread homes, and 3-unit row houses.',
    x: 56,
    z: 0,
    kind: 'neighbourhood',
  },
  {
    id: 'elf_mushroom_street',
    name: 'Elf & Mushroom Hollow',
    description: 'Enchanted elf cottages and mushroom homes west of the plaza.',
    x: -56,
    z: 0,
    kind: 'neighbourhood',
  },
  {
    id: 'frost_crescent',
    name: 'Frost & Igloo Crescent',
    description: 'Snow igloos, dome homes, and winter lodges in the south.',
    x: 0,
    z: 118,
    kind: 'neighbourhood',
  },
  {
    id: 'santas_workshop',
    name: "Santa's Workshop & Stables",
    description: 'Walled toy workshop, sorting chute, sleigh, and 4 harnessed reindeer.',
    x: -18,
    z: 45,
    kind: 'landmark',
  },
  {
    id: 'reindeer_stable',
    name: 'Reindeer Stable & Sleigh',
    description: "Santa's sleigh, 4 harnessed reindeer, stable, and Santa Claus.",
    x: -18,
    z: 61,
    kind: 'landmark',
  },
  {
    id: 'christmas_cafe',
    name: 'Christmas Cafe',
    description: 'Hot cocoa and warm lantern glow.',
    x: 24,
    z: 36,
    kind: 'landmark',
  },
  {
    id: 'gift_zone',
    name: 'Gift Collection Zone',
    description: 'Festive gift stacks waiting for holiday events.',
    x: 24,
    z: 62,
    kind: 'landmark',
  },
  {
    id: 'ice_skating_rink',
    name: 'Ice Skating Rink',
    description: 'Glide and skate across the glowing frozen village rink!',
    x: 0,
    z: 86,
    kind: 'arena',
  },
  {
    id: 'snowball_arena',
    name: 'Toymaker Snowball Fight',
    description: 'Buy snowballs (6 C) from Elf Toymaker and hit online players for +10 ChristCoins!',
    x: 96,
    z: -34,
    kind: 'arena',
  },
  {
    id: 'bike_race_circuit',
    name: 'Vice Village Bullet Bike Race',
    description: 'Solo (vs 4 NPCs) or 2-5 Player street checkpoint race for +150 ChristCoins!',
    x: -168,
    z: 73,
    kind: 'arena',
  },
  {
    id: 'monster_cave',
    name: 'East Perimeter Ice Cave',
    description: 'Mysterious rocky cave along the eastern snow perimeter.',
    x: 303,
    z: 96,
    kind: 'landmark',
  },
];

export const STATIC_CIRCLE_COLLIDERS: ColliderCircle[] = [
  // Giant Central Christmas Tree
  { id: 'plaza-giant-tree', x: 0, z: 0, radius: 2.6 },
  // Plaza & Park Snowmen
  { id: 'plaza-snowman', x: -6.5, z: 6.5, radius: 0.85 },
  { id: 'park-snowman-1', x: 20, z: 77, radius: 0.85 },
  { id: 'park-snowman-2', x: 26, z: 80, radius: 0.85 },
  { id: 'park-snowman-3', x: 22, z: 84, radius: 0.75 },
  // Plaza Nutcrackers
  { id: 'nutcracker-e', x: 4.5, z: 12.2, radius: 0.55 },
  { id: 'nutcracker-w', x: -4.5, z: 12.2, radius: 0.55 },
  // Inside Santa's walled compound: Workshop Santa, Main Santa, Sleigh & 4 Reindeer
  { id: 'santa-workshop-npc', x: -20.5, z: 40.5, radius: 0.65 },
  { id: 'santa-main-npc', x: -21.5, z: 64.6, radius: 0.65 },
  { id: 'santas-sleigh', x: -21.5, z: 61.5, radius: 1.4 },
  { id: 'reindeer-1', x: -18.0, z: 60.7, radius: 0.65 },
  { id: 'reindeer-2', x: -18.0, z: 62.3, radius: 0.65 },
  { id: 'reindeer-3', x: -14.8, z: 60.7, radius: 0.65 },
  { id: 'reindeer-4', x: -14.8, z: 62.3, radius: 0.65 },
  // Off-road Village Wells
  { id: 'well-plaza-se', x: 15.5, z: 24.5, radius: 1.15 },
  { id: 'well-park-se', x: 15.5, z: 72.5, radius: 1.15 },
  { id: 'well-west-corner', x: -41.5, z: 22.0, radius: 1.15 },
];

export const STATIC_BOX_COLLIDERS: ColliderBox[] = [
  // Santa's Workshop building inside unified walled compound
  { id: 'santas-workshop-bldg', minX: -32.8, maxX: -23.2, minZ: 28.2, maxZ: 35.8 },
  // Unified low walls enclosing Santa's Workshop + Reindeer Yard (-38..-9, 24..68) with East gate [42..48]
  { id: 'workshop-wall-w', minX: -38.3, maxX: -37.7, minZ: 23.7, maxZ: 68.3 },
  { id: 'workshop-wall-n', minX: -38.3, maxX: -8.7, minZ: 23.7, maxZ: 24.3 },
  { id: 'workshop-wall-s', minX: -38.3, maxX: -8.7, minZ: 67.7, maxZ: 68.3 },
  { id: 'workshop-wall-en', minX: -9.3, maxX: -8.7, minZ: 23.7, maxZ: 42.1 },
  { id: 'workshop-wall-es', minX: -9.3, maxX: -8.7, minZ: 47.9, maxZ: 68.3 },
  // Conveyor & Sorting Chute inside Workshop yard
  { id: 'workshop-chute', minX: -18.5, maxX: -16.5, minZ: 29.4, maxZ: 31.6 },
  { id: 'workshop-conveyor', minX: -18.8, maxX: -16.2, minZ: 33.0, maxZ: 35.0 },
  // Reindeer Stable & Feed Trough inside unified walled compound
  { id: 'reindeer-stable', minX: -34.2, maxX: -24.8, minZ: 51.3, maxZ: 56.7 },
  { id: 'reindeer-trough', minX: -22.7, maxX: -20.3, minZ: 51.6, maxZ: 53.4 },
  // Christmas Cafe & Gift Collection Zone
  { id: 'christmas-cafe', minX: 19.2, maxX: 28.8, minZ: 32.2, maxZ: 39.8 },
  { id: 'gift-zone-booth', minX: 21.5, maxX: 26.5, minZ: 60.2, maxZ: 63.8 },
  // Ice Skating Rink outer side rails (leaving North z=80 & South z=92 center gates [-4..4] open!)
  { id: 'rink-west-rail', minX: -12.1, maxX: -11.3, minZ: 80.0, maxZ: 92.0 },
  { id: 'rink-east-rail', minX: 11.3, maxX: 12.1, minZ: 80.0, maxZ: 92.0 },
  // Plaza benches
  { id: 'bench-n', minX: -1.4, maxX: 1.4, minZ: -8.3, maxZ: -6.9 },
  { id: 'bench-s', minX: -1.4, maxX: 1.4, minZ: 6.9, maxZ: 8.3 },
  { id: 'bench-w', minX: -8.3, maxX: -6.9, minZ: -1.4, maxZ: 1.4 },
  { id: 'bench-e', minX: 6.9, maxX: 8.3, minZ: -1.4, maxZ: 1.4 },
  // Toymaker's Snowball Shop counter & snow-fort cover bunkers (NE snow meadow around 96, -34)
  { id: 'toymaker-stall', minX: 93.8, maxX: 98.2, minZ: -31.1, maxZ: -28.9 },
  { id: 'arena-cover-w', minX: 87.2, maxX: 90.4, minZ: -39.8, maxZ: -38.4 },
  { id: 'arena-cover-e', minX: 101.6, maxX: 104.8, minZ: -38.8, maxZ: -37.4 },
];
