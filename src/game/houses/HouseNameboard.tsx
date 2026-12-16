import { useMemo } from 'react';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/gameConfig';

interface HouseNameboardProps {
  username: string;
  plotId: string;
  accentColor: string;
}

const signboardTextureCache = new Map<string, THREE.CanvasTexture>();
const MAX_CACHED_BOARDS = 64;

function getSignboardTexture(username: string, plotId: string): THREE.CanvasTexture {
  const key = `${username}|${plotId}`;
  const cached = signboardTextureCache.get(key);
  if (cached) return cached;

  if (signboardTextureCache.size >= MAX_CACHED_BOARDS) {
    const oldestKey = signboardTextureCache.keys().next().value;
    if (oldestKey) {
      signboardTextureCache.get(oldestKey)?.dispose();
      signboardTextureCache.delete(oldestKey);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0c182e';
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, 502, 150);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = `@${username}`;
    const fontSize = label.length > 18 ? 42 : label.length > 13 ? 48 : 54;
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label, 256, 60, 476);

    ctx.fillStyle = '#fde047';
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(plotId, 256, 118, 440);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  signboardTextureCache.set(key, tex);
  return tex;
}

/**
 * Crisp cached CanvasTexture signboard beside each nearby house gate
 * (high contrast for mobile & desktop without Troika WebWorker overhead).
 */
export function HouseNameboard({ username, plotId, accentColor }: HouseNameboardProps) {
  const zPos = WORLD_CONFIG.compoundHalfSize + 0.35;
  const texture = useMemo(() => getSignboardTexture(username, plotId), [username, plotId]);

  return (
    <group position={[-2.1, 0, zPos]}>
      <mesh position={[0, 1.5, 0.04]}>
        <boxGeometry args={[2.68, 0.88, 0.14]} />
        <meshStandardMaterial color={accentColor} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.5, 0.12]}>
        <planeGeometry args={[2.48, 0.74]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
