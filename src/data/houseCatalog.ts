import type { HouseTypeId, NeighbourhoodId } from '../types/game';

export interface HouseModelSpec {
  id: HouseTypeId;
  label: string;
  neighbourhoodId: NeighbourhoodId;
  modelUrl: string;
  targetHeight: number;
  maxFootprintXZ: number;
  isRowHouse?: boolean;
  /** High-poly models loaded/rendered only when player is very close to preserve FPS */
  heavyModel?: boolean;
  proxyWallColor: string;
  proxyRoofColor: string;
}

export const HOUSE_CATALOG: Record<HouseTypeId, HouseModelSpec> = {
  'christmas-village-house': {
    id: 'christmas-village-house',
    label: 'Christmas Village House',
    neighbourhoodId: 'christmas_village_street',
    modelUrl: '/assets/models/houses/christmas-village-house.glb',
    targetHeight: 5.4,
    maxFootprintXZ: 7.4,
    proxyWallColor: '#f6efe6',
    proxyRoofColor: '#c62828',
  },
  'cottage-house': {
    id: 'cottage-house',
    label: 'Snowy Cottage',
    neighbourhoodId: 'christmas_village_street',
    modelUrl: '/assets/models/houses/cottage-house.glb',
    targetHeight: 5.6,
    maxFootprintXZ: 7.4,
    proxyWallColor: '#fff3e0',
    proxyRoofColor: '#1b5e20',
  },
  'tiny-house': {
    id: 'tiny-house',
    label: 'Cozy Tiny Home',
    neighbourhoodId: 'christmas_village_street',
    modelUrl: '/assets/models/houses/tiny-house.glb',
    targetHeight: 4.3,
    maxFootprintXZ: 7.2,
    proxyWallColor: '#e3f2fd',
    proxyRoofColor: '#ad1457',
  },
  'gingerbread-house': {
    id: 'gingerbread-house',
    label: 'Gingerbread House',
    neighbourhoodId: 'gingerbread_lane',
    modelUrl: '/assets/models/houses/gingerbread-house.glb',
    targetHeight: 5.4,
    maxFootprintXZ: 7.2,
    proxyWallColor: '#d7a86e',
    proxyRoofColor: '#f5f5f5',
  },
  'gingerbread-house-v1-lod0': {
    id: 'gingerbread-house-v1-lod0',
    label: 'Candy Gingerbread',
    neighbourhoodId: 'gingerbread_lane',
    modelUrl: '/assets/models/houses/gingerbread-house-v1-lod0.glb',
    targetHeight: 5.4,
    maxFootprintXZ: 7.2,
    proxyWallColor: '#c68b59',
    proxyRoofColor: '#d32f2f',
  },
  'realistic-gingerbread-house': {
    id: 'realistic-gingerbread-house',
    label: 'Royal Gingerbread Manor',
    neighbourhoodId: 'gingerbread_lane',
    modelUrl: '/assets/models/houses/realistic-gingerbread-house.glb',
    targetHeight: 5.2,
    maxFootprintXZ: 7.2,
    heavyModel: true,
    proxyWallColor: '#b97a57',
    proxyRoofColor: '#fff8e1',
  },
  'row-houses': {
    id: 'row-houses',
    label: 'Townhouse Row (3 Homes)',
    neighbourhoodId: 'gingerbread_lane',
    modelUrl: '/assets/models/houses/row-houses.glb',
    targetHeight: 7.2,
    maxFootprintXZ: 28.0,
    isRowHouse: true,
    proxyWallColor: '#fce4ec',
    proxyRoofColor: '#8e24aa',
  },
  'elf-cottage': {
    id: 'elf-cottage',
    label: 'Elf Cottage',
    neighbourhoodId: 'elf_mushroom_street',
    modelUrl: '/assets/models/houses/elf-cottage.glb',
    targetHeight: 5.4,
    maxFootprintXZ: 7.6,
    proxyWallColor: '#e8f5e9',
    proxyRoofColor: '#2e7d32',
  },
  'fantasy-mushroom-house': {
    id: 'fantasy-mushroom-house',
    label: 'Fantasy Mushroom Home',
    neighbourhoodId: 'elf_mushroom_street',
    modelUrl: '/assets/models/houses/fantasy-mushroom-house.glb',
    targetHeight: 5.5,
    maxFootprintXZ: 7.2,
    proxyWallColor: '#f3e5f5',
    proxyRoofColor: '#c62828',
  },
  'mushroom-house': {
    id: 'mushroom-house',
    label: 'Enchanted Mushroom Cottage',
    neighbourhoodId: 'elf_mushroom_street',
    modelUrl: '/assets/models/houses/mushroom-house.glb',
    targetHeight: 5.5,
    maxFootprintXZ: 7.2,
    heavyModel: true,
    proxyWallColor: '#ede7f6',
    proxyRoofColor: '#d32f2f',
  },
  'dome-house': {
    id: 'dome-house',
    label: 'Winter Dome House',
    neighbourhoodId: 'frost_crescent',
    modelUrl: '/assets/models/houses/dome-house.glb',
    targetHeight: 4.8,
    maxFootprintXZ: 7.6,
    proxyWallColor: '#e1f5fe',
    proxyRoofColor: '#0288d1',
  },
  igloo: {
    id: 'igloo',
    label: 'Snow Igloo',
    neighbourhoodId: 'frost_crescent',
    modelUrl: '/assets/models/houses/igloo.glb',
    targetHeight: 3.6,
    maxFootprintXZ: 7.2,
    proxyWallColor: '#f4f8fb',
    proxyRoofColor: '#b3e5fc',
  },
  'adobe-house': {
    id: 'adobe-house',
    label: 'Warm Winter Lodge',
    neighbourhoodId: 'frost_crescent',
    modelUrl: '/assets/models/houses/adobe-house.glb',
    targetHeight: 4.8,
    maxFootprintXZ: 7.6,
    proxyWallColor: '#ffe0b2',
    proxyRoofColor: '#6d4c41',
  },
};

export const HOUSE_TYPES_BY_NEIGHBOURHOOD: Record<NeighbourhoodId, HouseTypeId[]> = {
  christmas_village_street: ['christmas-village-house', 'cottage-house', 'tiny-house'],
  gingerbread_lane: [
    'gingerbread-house',
    'gingerbread-house-v1-lod0',
    'realistic-gingerbread-house',
  ],
  elf_mushroom_street: [
    'elf-cottage',
    'fantasy-mushroom-house',
    'mushroom-house',
  ],
  frost_crescent: ['dome-house', 'igloo', 'adobe-house'],
};

export const NEIGHBOURHOOD_LABELS: Record<NeighbourhoodId, string> = {
  christmas_village_street: 'Christmas Village Ave',
  gingerbread_lane: 'Gingerbread & Rowhouse Lane',
  elf_mushroom_street: 'Elf & Mushroom Hollow',
  frost_crescent: 'Frost & Igloo Crescent',
};
