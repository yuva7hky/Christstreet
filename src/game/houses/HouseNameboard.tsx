import { useMemo } from 'react';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/gameConfig';

interface HouseNameboardProps {
  username: string;
  plotId: string;
  accentColor: string;
}

const signboardTextureCache = new Map<string, THREE.CanvasTexture>();
const MAX_CACHED_BOARDS = 48;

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
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#132036';
    ctx.fillRect(0, 0, 256, 72);

    ctx.strokeStyle = 'rgba(255, 213, 79, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, 250, 66);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = `@${username}`;
    const fontSize = label.length > 18 ? 19 : label.length > 13 ? 22 : 25;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label, 128, 27, 236);

    ctx.fillStyle = '#ffd54f';
    ctx.font = '700 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(plotId, 128, 53, 220);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  signboardTextureCache.set(key, tex);
  return tex;
}

/**
 * Lightweight cached CanvasTexture signboard beside each nearby house gate
 * (zero Troika SDF WebWorker overhead when walking down streets).
 */
export function HouseNameboard({ username, plotId, accentColor }: HouseNameboardProps) {
  const zPos = WORLD_CONFIG.compoundHalfSize + 0.35;
  const texture = useMemo(() => getSignboardTexture(username, plotId), [username, plotId]);

  return (
    <group position={[-2.1, 0, zPos]}>
      <mesh position={[0, 1.38, 0.04]}>
        <boxGeometry args={[2.35, 0.72, 0.12]} />
        <meshStandardMaterial color={accentColor} roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.38, 0.11]}>
        <planeGeometry args={[2.16, 0.58]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
