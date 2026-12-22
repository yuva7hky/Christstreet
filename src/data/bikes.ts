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
 * 32 sidewalk platform spawn spots spanning ALL 4 residential streets, cross-streets,
 * and South Public District (every spot sits on ±4.0 curb platform, off intersections).
 */
export const SIDEWALK_BIKE_SPOTS: SidewalkBikeSpot[] = [
  // Christmas Village Ave (North main + cross-streets)
  { id: 'spot-n1', x: 4.0, z: -29, rotY: 0 },
  { id: 'spot-n2', x: -4.0, z: -42, rotY: Math.PI },
  { id: 'spot-n3', x: 4.0, z: -66, rotY: 0 },
  { id: 'spot-n4', x: -4.0, z: -98, rotY: Math.PI },
  { id: 'spot-n5', x: 4.0, z: -130, rotY: 0 },
  { id: 'spot-nc1', x: -30, z: -47.0, rotY: Math.PI / 2 },
  { id: 'spot-nc2', x: 30, z: -55.0, rotY: -Math.PI / 2 },
  { id: 'spot-nc3', x: -30, z: -79.0, rotY: Math.PI / 2 },

  // Elf & Mushroom Hollow (West main + side streets)
  { id: 'spot-w1', x: -30, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w2', x: -58, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w3', x: -88, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-w4', x: -120, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-w5', x: -154, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-ws1', x: -58, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-ws2', x: -88, z: 68.0, rotY: -Math.PI / 2 },

  // Gingerbread & Rowhouse Lane (East main + side streets)
  { id: 'spot-e1', x: 30, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-e2', x: 60, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-e3', x: 102, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-e4', x: 146, z: -4.0, rotY: Math.PI / 2 },
  { id: 'spot-e5', x: 192, z: 4.0, rotY: -Math.PI / 2 },
  { id: 'spot-es1', x: 60, z: 28.0, rotY: Math.PI / 2 },
  { id: 'spot-es2', x: 102, z: 68.0, rotY: -Math.PI / 2 },

  // South Public District & Frost Crescent (South main + cross-streets)
  { id: 'spot-s1', x: 4.0, z: 27, rotY: 0 },
  { id: 'spot-s2', x: 4.0, z: 50, rotY: 0 },
  { id: 'spot-s3', x: -4.0, z: 72, rotY: Math.PI },
  { id: 'spot-s4', x: 4.0, z: 112, rotY: 0 },
  { id: 'spot-s5', x: -4.0, z: 148, rotY: Math.PI },
  { id: 'spot-s6', x: 4.0, z: 180, rotY: 0 },
  { id: 'spot-sc1', x: -30, z: 137.0, rotY: Math.PI / 2 },
  { id: 'spot-sc2', x: 30, z: 129.0, rotY: -Math.PI / 2 },
  { id: 'spot-sc3', x: -30, z: 169.0, rotY: Math.PI / 2 },
  { id: 'spot-sc4', x: 30, z: 193.0, rotY: -Math.PI / 2 },
];
