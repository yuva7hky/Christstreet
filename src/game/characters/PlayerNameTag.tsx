import { useMemo } from 'react';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';

interface PlayerNameTagProps {
  username: string;
  isLocal?: boolean;
  chatMessage?: string | null;
}

const chatBubbleCache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();
const MAX_CHAT_CACHE = 32;

function getChatBubbleTexture(message: string): { tex: THREE.CanvasTexture; aspect: number } {
  const cached = chatBubbleCache.get(message);
  if (cached) return cached;

  if (chatBubbleCache.size >= MAX_CHAT_CACHE) {
    const oldest = chatBubbleCache.keys().next().value;
    if (oldest) {
      chatBubbleCache.get(oldest)?.tex.dispose();
      chatBubbleCache.delete(oldest);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 512, 148);

    // Measure wrapped lines (max 2 lines)
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    const words = message.trim().split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= 430) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
        if (lines.length === 1) break;
      }
    }
    if (current && lines.length < 2) {
      lines.push(current);
    }
    if (lines.length === 0) lines.push(message.slice(0, 32));

    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 110);
    const boxW = Math.min(488, maxLineW + 52);
    const boxH = lines.length === 2 ? 104 : 74;
    const boxX = (512 - boxW) / 2;
    const boxY = 128 - boxH;
    const r = 22;

    // Rounded white speech bubble
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.moveTo(boxX + r, boxY);
    ctx.lineTo(boxX + boxW - r, boxY);
    ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + r);
    ctx.lineTo(boxX + boxW, boxY + boxH - r);
    ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - r, boxY + boxH);
    ctx.lineTo(272, boxY + boxH);
    ctx.lineTo(256, 145);
    ctx.lineTo(240, boxY + boxH);
    ctx.lineTo(boxX + r, boxY + boxH);
    ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - r);
    ctx.lineTo(boxX, boxY + r);
    ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (lines.length === 1) {
      ctx.fillText(lines[0], 256, boxY + boxH / 2 + 1, 444);
    } else {
      ctx.fillText(lines[0], 256, boxY + boxH / 2 - 18, 444);
      ctx.fillText(lines[1], 256, boxY + boxH / 2 + 20, 444);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const entry = { tex, aspect: 512 / 148 };
  chatBubbleCache.set(message, entry);
  return entry;
}

/**
 * Floating 3D billboard username tag + temporary overhead speech bubble in WebGL.
 */
export function PlayerNameTag({
  username,
  isLocal = false,
  chatMessage = null,
}: PlayerNameTagProps) {
  const bubble = useMemo(
    () => (chatMessage ? getChatBubbleTexture(chatMessage) : null),
    [chatMessage]
  );

  return (
    <Billboard position={[0, 2.38, 0]} follow>
      {bubble && (
        <mesh position={[0, 0.56, 0.02]}>
          <planeGeometry args={[0.76 * bubble.aspect, 0.76]} />
          <meshBasicMaterial map={bubble.tex} transparent toneMapped={false} />
        </mesh>
      )}
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[Math.max(1.35, username.length * 0.13 + 0.5), 0.36]} />
        <meshBasicMaterial
          color={isLocal ? '#142642' : '#0f172a'}
          transparent
          opacity={0.78}
        />
      </mesh>
      <Text
        fontSize={0.18}
        color={isLocal ? '#ffd54f' : '#ffffff'}
        anchorX="center"
        anchorY="middle"
      >
        {`@${username}`}
      </Text>
    </Billboard>
  );
}
