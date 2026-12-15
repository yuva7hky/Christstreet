export interface CharacterOutfit {
  id: string;
  name: string;
  tag: string;
  accentColor: string;
  modelUrl: string;
}

export const CHARACTER_OUTFITS: CharacterOutfit[] = [
  {
    id: 'cozy-explorer',
    name: 'Pine Explorer',
    tag: 'Backpack & Scarf',
    accentColor: '#1d4325',
    modelUrl: '/assets/models/characters/cozy-explorer.glb',
  },
  {
    id: 'cozy-wizard',
    name: 'Frost Wizard',
    tag: 'Hat & Staff',
    accentColor: '#347cce',
    modelUrl: '/assets/models/characters/cozy-wizard.glb',
  },
  {
    id: 'cozy-ranger',
    name: 'Winter Ranger',
    tag: 'Forest Cape',
    accentColor: '#659254',
    modelUrl: '/assets/models/characters/cozy-ranger.glb',
  },
  {
    id: 'cozy-woodlander',
    name: 'Holly Scout',
    tag: 'Satchel & Bow',
    accentColor: '#528047',
    modelUrl: '/assets/models/characters/cozy-woodlander.glb',
  },
  {
    id: 'cozy-spark',
    name: 'Starlight Mage',
    tag: 'Glowing Wand',
    accentColor: '#4caf50',
    modelUrl: '/assets/models/characters/cozy-spark.glb',
  },
  {
    id: 'cozy-hatter',
    name: 'Festive Hatter',
    tag: 'Cozy Hat & Lantern',
    accentColor: '#2e7d32',
    modelUrl: '/assets/models/characters/cozy-hatter.glb',
  },
  {
    id: 'cozy-torchbearer',
    name: 'Flame Keeper',
    tag: 'Warm Torch',
    accentColor: '#e76188',
    modelUrl: '/assets/models/characters/cozy-torchbearer.glb',
  },
  {
    id: 'cozy-knight',
    name: 'Snow Knight',
    tag: 'Winter Armor',
    accentColor: '#2b6cb0',
    modelUrl: '/assets/models/characters/cozy-knight.glb',
  },
];

export function getCharacterOutfitById(id: string): CharacterOutfit {
  return CHARACTER_OUTFITS.find((o) => o.id === id) ?? CHARACTER_OUTFITS[0];
}

export function getRandomCharacterOutfit(): CharacterOutfit {
  const index = Math.floor(Math.random() * CHARACTER_OUTFITS.length);
  return CHARACTER_OUTFITS[index];
}
