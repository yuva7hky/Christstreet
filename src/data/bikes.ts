export type VehicleKind =
  | 'bmx-bike'
  | 'mountain-bike'
  | 'kick-scooter'
  | 'motorcycle'
  | 'snowmobile'
  | 'snowboard';

export interface VehicleSpec {
  id: VehicleKind;
  name: string;
  modelUrl: string;
  targetHeight: number;
  maxFootprintXZ: number;
  rideSpeed: number;
  riderOffsetY: number;
  riderOffsetZ: number;
  passengerOffsetZ: number;
  passengerOffsetY: number;
  extraRotY: number;
}

export const VEHICLE_CATALOG: Record<VehicleKind, VehicleSpec> = {
  'bmx-bike': {
    id: 'bmx-bike',
    name: 'BMX Bike',
    modelUrl: '/assets/models/bikes/bmx-bike.glb',
    targetHeight: 1.05,
    maxFootprintXZ: 1.6,
    rideSpeed: 15.5,
    riderOffsetY: 0.34,
    riderOffsetZ: -0.18,
    passengerOffsetZ: -0.48,
    passengerOffsetY: 0.36,
    extraRotY: 0,
  },
  'mountain-bike': {
    id: 'mountain-bike',
    name: 'Mountain Bike',
    modelUrl: '/assets/models/bikes/mountain-bike.glb',
    targetHeight: 1.15,
    maxFootprintXZ: 1.7,
    rideSpeed: 16.5,
    riderOffsetY: 0.38,
    riderOffsetZ: -0.22,
    passengerOffsetZ: -0.52,
    passengerOffsetY: 0.40,
    extraRotY: 0,
  },
  'kick-scooter': {
    id: 'kick-scooter',
    name: 'Kick Scooter',
    modelUrl: '/assets/models/bikes/kick-scooter.glb',
    targetHeight: 1.0,
    maxFootprintXZ: 1.3,
    rideSpeed: 14.2,
    riderOffsetY: 0.16,
    riderOffsetZ: -0.10,
    passengerOffsetZ: -0.38,
    passengerOffsetY: 0.16,
    extraRotY: 0,
  },
  motorcycle: {
    id: 'motorcycle',
    name: 'Christmas Motorcycle',
    modelUrl: '/assets/models/bikes/motorcycle.glb',
    targetHeight: 1.2,
    maxFootprintXZ: 1.9,
    rideSpeed: 19.0,
    riderOffsetY: 0.35,
    riderOffsetZ: -0.30,
    passengerOffsetZ: -0.60,
    passengerOffsetY: 0.38,
    extraRotY: 0,
  },
  snowmobile: {
    id: 'snowmobile',
    name: 'Snowmobile',
    modelUrl: '/assets/models/bikes/snowmobile.glb',
    targetHeight: 1.15,
    maxFootprintXZ: 2.3,
    rideSpeed: 18.5,
    riderOffsetY: 0.36,
    riderOffsetZ: -0.38,
    passengerOffsetZ: -0.68,
    passengerOffsetY: 0.38,
    extraRotY: 0,
  },
  snowboard: {
    id: 'snowboard',
    name: 'Pro Snowboard',
    modelUrl: '/assets/models/bikes/snowboard.glb',
    targetHeight: 0.28,
    maxFootprintXZ: 1.55,
    rideSpeed: 15.0,
    riderOffsetY: 0.12,
    riderOffsetZ: 0.0,
    passengerOffsetZ: -0.44,
    passengerOffsetY: 0.14,
    extraRotY: Math.PI / 2,
  },
};

export const VEHICLE_KINDS: VehicleKind[] = Object.keys(VEHICLE_CATALOG) as VehicleKind[];

export function pickRandomVehicleKind(): VehicleKind {
  return VEHICLE_KINDS[Math.floor(Math.random() * VEHICLE_KINDS.length)];
}

export interface SidewalkBikeSpot {
  id: string;
  x: number;
  z: number;
  rotY: number;
}

/**
 * Street platform spawn spots across ALL 4 neighbourhoods & cross-streets.
 * Each street block has 1-2 vehicles max parked cleanly on ±4.0 sidewalk curbs (off intersections).
 */
export const SIDEWALK_BIKE_SPOTS: SidewalkBikeSpot[] = [
  // Christmas Village Ave (North main + all 4 cross-streets)
  { id: 'spot-n1', x: 4.0, z: -29, rotY: 0 },
  { id: 'spot-n2', x: -4.0, z: -42, rotY: Math.PI },
  { id: 'spot-n3', x: 4.0, z: -66, rotY: 0 },
  { id: 'spot-n4', x: -4.0, z: -98, rotY: Math.PI },
  { id: 'spot-n5', x: 4.0, z: -130, rotY: 0 },
  { id: 'spot-n6', x: -4.0, z: -158, rotY: Math.PI },
  { id: 'spot-nc1', x: -28, z: -47.0, rotY: Math.PI / 2 },
  { id: 'spot-nc2', x: 34, z: -55.0, rotY: -Math.PI / 2 },
  { id: 'spot-nc3', x: -52, z: -79.0, rotY: Math.PI / 2 },
  { id: 'spot-nc4', x: 26, z: -87.0, rotY: -Math.PI / 2 },
  { id: 'spot-nc5', x: -28, z: -111.0, rotY: Math.PI / 2 },
  { id: 'spot-nc6', x: 52, z: -119.0, rotY: -Math.PI / 2 },
  { id: 'spot-nc7', x: -52, z: -143.0, rotY: Math.PI / 2 },
  { id: 'spot-nc8', x: 28, z: -151.0, rotY: -Math.PI / 2 },

  // Elf & Mushroom Hollow (West main + z=32, z=64 & N-S side streets out to -312)
  { id: 'spot-w1', x: -30, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w2', x: -56, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w3', x: -88, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w4', x: -120, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w5', x: -152, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w6', x: -184, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w7', x: -216, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w8', x: -248, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w9', x: -280, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w10', x: -312, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-ws1', x: -56, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-ws2', x: -120, z: 36.0, rotY: -Math.PI / 2 },
  { id: 'spot-ws3', x: -184, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-ws4', x: -248, z: 36.0, rotY: -Math.PI / 2 },
  { id: 'spot-ws5', x: -312, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-ws6', x: -88, z: 68.0, rotY: -Math.PI / 2 },
  { id: 'spot-ws7', x: -152, z: 60.0, rotY: Math.PI / 2 },
  { id: 'spot-ws8', x: -216, z: 68.0, rotY: -Math.PI / 2 },
  { id: 'spot-ws9', x: -280, z: 60.0, rotY: Math.PI / 2 },
  { id: 'spot-wn1', x: -76.0, z: 16, rotY: 0 },
  { id: 'spot-wn2', x: -100.0, z: 48, rotY: Math.PI },
  { id: 'spot-wn3', x: -132.0, z: 16, rotY: 0 },
  { id: 'spot-wn4', x: -204.0, z: 48, rotY: Math.PI },
  { id: 'spot-wn5', x: -260.0, z: 16, rotY: 0 },
  { id: 'spot-wn6', x: -292.0, z: 48, rotY: Math.PI },

  // Gingerbread & Rowhouse Lane (East main + z=32, z=64 & N-S side streets out to +275)
  { id: 'spot-e1', x: 30, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-e2', x: 60, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-e3', x: 104, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-e4', x: 148, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-e5', x: 190, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-e6', x: 234, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-e7', x: 275, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-es1', x: 60, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-es2', x: 104, z: 36.0, rotY: -Math.PI / 2 },
  { id: 'spot-es3', x: 148, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-es4', x: 190, z: 36.0, rotY: -Math.PI / 2 },
  { id: 'spot-es5', x: 234, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-es6', x: 275, z: 36.0, rotY: -Math.PI / 2 },
  { id: 'spot-es7', x: 104, z: 68.0, rotY: -Math.PI / 2 },
  { id: 'spot-es8', x: 148, z: 60.0, rotY: Math.PI / 2 },
  { id: 'spot-es9', x: 190, z: 68.0, rotY: -Math.PI / 2 },
  { id: 'spot-es10', x: 234, z: 60.0, rotY: Math.PI / 2 },
  { id: 'spot-es11', x: 275, z: 68.0, rotY: -Math.PI / 2 },
  { id: 'spot-en1', x: 87.0, z: 16, rotY: 0 },
  { id: 'spot-en2', x: 122.0, z: 48, rotY: Math.PI },
  { id: 'spot-en3', x: 173.0, z: 16, rotY: 0 },
  { id: 'spot-en4', x: 208.0, z: 48, rotY: Math.PI },
  { id: 'spot-en5', x: 259.0, z: 16, rotY: 0 },

  // South Public District & Frost Crescent (South main + all 4 cross-streets)
  { id: 'spot-s1', x: 4.0, z: 27, rotY: 0 },
  { id: 'spot-s2', x: 4.0, z: 50, rotY: 0 },
  { id: 'spot-s3', x: -4.0, z: 72, rotY: Math.PI },
  { id: 'spot-s4', x: 4.0, z: 112, rotY: 0 },
  { id: 'spot-s5', x: -4.0, z: 148, rotY: Math.PI },
  { id: 'spot-s6', x: 4.0, z: 180, rotY: 0 },
  { id: 'spot-s7', x: -4.0, z: 212, rotY: Math.PI },
  { id: 'spot-s8', x: 4.0, z: 244, rotY: 0 },
  { id: 'spot-sc1', x: -30, z: 137.0, rotY: Math.PI / 2 },
  { id: 'spot-sc2', x: 30, z: 129.0, rotY: -Math.PI / 2 },
  { id: 'spot-sc3', x: -52, z: 169.0, rotY: Math.PI / 2 },
  { id: 'spot-sc4', x: 28, z: 161.0, rotY: -Math.PI / 2 },
  { id: 'spot-sc5', x: -28, z: 201.0, rotY: Math.PI / 2 },
  { id: 'spot-sc6', x: 52, z: 193.0, rotY: -Math.PI / 2 },
  { id: 'spot-sc7', x: -52, z: 233.0, rotY: Math.PI / 2 },
  { id: 'spot-sc8', x: 28, z: 225.0, rotY: -Math.PI / 2 },
];
