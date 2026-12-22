import { useEffect, useRef, type MutableRefObject } from 'react';
import { WORLD_LOCATIONS } from '../../data/worldLocations';
import type { RemotePlayerRuntime } from '../multiplayer/multiplayerTypes';
import type { PlayerRuntimeState, SampleResidentHouse, WorldLocation } from '../../types/game';

interface MinimapProps {
  playerStateRef: MutableRefObject<PlayerRuntimeState>;
  remoteMapRef: MutableRefObject<Map<string, RemotePlayerRuntime>>;
  houses: SampleResidentHouse[];
  localResident: SampleResidentHouse;
  missionTarget?: { x: number; z: number } | null;
  isMissionActive?: boolean;
}

const RADAR_WORLD_RADIUS = 95;

const ROAD_SEGMENTS: Array<[number, number, number, number]> = [
  // Main North-South and West-East avenues
  [0, -170, 0, 260],
  [-328, 0, 295, 0],
  // North & Frost residential cross streets
  [-70, -51, 70, -51],
  [-70, -83, 70, -83],
  [-70, -115, 70, -115],
  [-70, -147, 70, -147],
  [-70, 133, 70, 133],
  [-70, 165, 70, 165],
  [-70, 197, 70, 197],
  [-70, 229, 70, 229],
  // West neighborhood avenues
  [-328, 32, -42, 32],
  [-328, 64, -42, 64],
  [-72, -16, -72, 78],
  [-104, -16, -104, 78],
  [-136, -16, -136, 78],
  [-168, -16, -168, 78],
  [-200, -16, -200, 78],
  [-232, -16, -232, 78],
  [-264, -16, -264, 78],
  [-296, -16, -296, 78],
  // East neighborhood avenues
  [42, 32, 295, 32],
  [42, 64, 295, 64],
  [83, -16, 83, 78],
  [126, -16, 126, 78],
  [169, -16, 169, 78],
  [212, -16, 212, 78],
  [255, -16, 255, 78],
];

interface LandmarkMeta {
  color: string;
  shortLabel: string;
  type: 'plaza' | 'workshop' | 'stables' | 'cafe' | 'gift' | 'rink' | 'race';
}

function getLandmarkMeta(location: WorldLocation): LandmarkMeta | null {
  switch (location.id) {
    case 'central_plaza':
      return { color: '#facc15', shortLabel: 'PLAZA', type: 'plaza' };
    case 'santas_workshop':
      return { color: '#ef4444', shortLabel: 'SANTA', type: 'workshop' };
    case 'reindeer_stable':
      return { color: '#f59e0b', shortLabel: 'SLEIGH', type: 'stables' };
    case 'christmas_cafe':
      return { color: '#fb923c', shortLabel: 'CAFE', type: 'cafe' };
    case 'gift_zone':
      return { color: '#4ade80', shortLabel: 'GIFTS', type: 'gift' };
    case 'ice_skating_rink':
      return { color: '#38bdf8', shortLabel: 'RINK', type: 'rink' };
    case 'snowball_arena':
      return { color: '#60a5fa', shortLabel: 'SNOW', type: 'rink' };
    case 'bike_race_circuit':
      return { color: '#ec4899', shortLabel: 'RACE', type: 'race' };
    default:
      return null;
  }
}

function drawHouseGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.save();
  ctx.translate(x, y);
  // Roof
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.72);
  ctx.lineTo(radius * 0.68, -radius * 0.05);
  ctx.lineTo(-radius * 0.68, -radius * 0.05);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // Base
  ctx.fillRect(-radius * 0.48, -radius * 0.06, radius * 0.96, radius * 0.65);
  ctx.restore();
}

function drawLandmarkGlyph(
  ctx: CanvasRenderingContext2D,
  type: LandmarkMeta['type'],
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);

  // Dark GTA blip backing circle
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 13, 27, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;

  const r = size * 0.56;
  switch (type) {
    case 'plaza': {
      // Stylized pine tree / star
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, r * 0.55);
      ctx.lineTo(-r * 0.85, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-r * 0.2, r * 0.52, r * 0.4, r * 0.38);
      break;
    }
    case 'workshop': {
      // Warehouse gable roof + chimney
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.lineTo(-r * 0.9, -r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-r * 0.65, -r * 0.05, r * 1.3, r * 0.82);
      ctx.fillStyle = '#081020';
      ctx.fillRect(-r * 0.22, r * 0.22, r * 0.44, r * 0.55);
      break;
    }
    case 'stables': {
      // Sleigh runner / antler crescent
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.55);
      ctx.quadraticCurveTo(0, r * 0.85, r * 0.82, r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cafe': {
      // Coffee mug silhouette
      ctx.fillRect(-r * 0.55, -r * 0.35, r * 0.9, r * 0.95);
      ctx.beginPath();
      ctx.arc(r * 0.45, r * 0.1, r * 0.3, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    }
    case 'gift': {
      // Wrapped gift box + cross ribbon
      ctx.strokeRect(-r * 0.62, -r * 0.55, r * 1.24, r * 1.15);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(0, r * 0.6);
      ctx.moveTo(-r * 0.62, 0);
      ctx.lineTo(r * 0.62, 0);
      ctx.stroke();
      break;
    }
    case 'rink': {
      // Ice skate / snowflake cross
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -r * 0.75, Math.sin(a) * -r * 0.75);
        ctx.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75);
        ctx.stroke();
      }
      break;
    }
    case 'race': {
      // Checkered flag / bike race arrow
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.72);
      ctx.lineTo(-r * 0.55, -r * 0.72);
      ctx.lineTo(r * 0.72, -r * 0.25);
      ctx.lineTo(-r * 0.55, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function Minimap({
  playerStateRef,
  remoteMapRef,
  houses,
  localResident,
  missionTarget = null,
  isMissionActive = false,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const housesRef = useRef(houses);
  const localResidentRef = useRef(localResident);
  const missionTargetRef = useRef(missionTarget);
  const isMissionActiveRef = useRef(isMissionActive);

  housesRef.current = houses;
  localResidentRef.current = localResident;
  missionTargetRef.current = missionTarget;
  isMissionActiveRef.current = isMissionActive;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = 0;

    const renderFrame = () => {
      const rect = canvas.getBoundingClientRect();
      const cssSize = Math.max(76, Math.round(rect.width || 112));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelSize = Math.round(cssSize * dpr);

      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const center = cssSize / 2;
      const radarRadius = center - 4;
      const scale = radarRadius / RADAR_WORLD_RADIUS;

      const player = playerStateRef.current;
      const px = player.x;
      const pz = player.z;
      const home = localResidentRef.current.plot;

      ctx.clearRect(0, 0, cssSize, cssSize);

      // Clip interior to circular radar
      ctx.save();
      ctx.beginPath();
      ctx.arc(center, center, radarRadius, 0, Math.PI * 2);
      ctx.clip();

      // Deep winter night radar fill
      const bgGrad = ctx.createRadialGradient(center, center, 4, center, center, radarRadius);
      bgGrad.addColorStop(0, '#10203d');
      bgGrad.addColorStop(1, '#070f1f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssSize, cssSize);

      // Subtle radar range rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (const frac of [0.38, 0.72]) {
        ctx.beginPath();
        ctx.arc(center, center, radarRadius * frac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Roads (North-up: world +X -> right, world +Z -> down)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = Math.max(2.2, 6 * scale);
      ctx.lineCap = 'round';
      for (const [x1, z1, x2, z2] of ROAD_SEGMENTS) {
        const sx1 = center + (x1 - px) * scale;
        const sy1 = center + (z1 - pz) * scale;
        const sx2 = center + (x2 - px) * scale;
        const sy2 = center + (z2 - pz) * scale;
        if (
          Math.max(sx1, sx2) < -16 ||
          Math.min(sx1, sx2) > cssSize + 16 ||
          Math.max(sy1, sy2) < -16 ||
          Math.min(sy1, sy2) > cssSize + 16
        ) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
      }

      // Central Plaza ring
      const plazaSx = center + (0 - px) * scale;
      const plazaSy = center + (0 - pz) * scale;
      if (Math.hypot(plazaSx - center, plazaSy - center) < radarRadius + 24) {
        ctx.beginPath();
        ctx.arc(plazaSx, plazaSy, 16 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Nearby resident house plots as muted dots
      ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
      const maxSq = (RADAR_WORLD_RADIUS + 8) * (RADAR_WORLD_RADIUS + 8);
      for (const house of housesRef.current) {
        const dx = house.plot.plotX - px;
        const dz = house.plot.plotZ - pz;
        if (dx * dx + dz * dz > maxSq) continue;
        const hx = center + dx * scale;
        const hy = center + dz * scale;
        ctx.fillRect(hx - 1.2, hy - 1.2, 2.4, 2.4);
      }

      const labelQueue: Array<{ x: number; y: number; text: string; color: string }> = [];
      const missionMode = isMissionActiveRef.current;
      const objective = missionTargetRef.current;

      if (!missionMode) {
        // Remote online players (hidden in solo mission radar)
        for (const remote of remoteMapRef.current.values()) {
          const dx = remote.currentX - px;
          const dz = remote.currentZ - pz;
          const distWorld = Math.hypot(dx, dz);
          const clampedWorld = Math.min(distWorld, RADAR_WORLD_RADIUS - 8);
          const factor = distWorld > 0.001 ? clampedWorld / distWorld : 0;
          const rx = center + dx * factor * scale;
          const ry = center + dz * factor * scale;

          ctx.beginPath();
          ctx.arc(rx, ry, distWorld <= RADAR_WORLD_RADIUS ? 3.2 : 2.5, 0, Math.PI * 2);
          ctx.fillStyle = '#22d3ee';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#082f49';
          ctx.stroke();
        }

        // Landmarks (GTA symbols — edge-clamped when distant, full icon + short label when close)
        for (const loc of WORLD_LOCATIONS) {
          const meta = getLandmarkMeta(loc);
          if (!meta) continue;

          const dx = loc.x - px;
          const dz = loc.z - pz;
          const distWorld = Math.hypot(dx, dz);
          const maxDrawRadius = radarRadius - 8;
          const rawDistPx = distWorld * scale;
          const clamped = rawDistPx > maxDrawRadius;
          const drawDistPx = clamped ? maxDrawRadius : rawDistPx;
          const angle = Math.atan2(dz, dx);
          const sx = center + Math.cos(angle) * drawDistPx;
          const sy = center + Math.sin(angle) * drawDistPx;

          const proximityBoost = distWorld < 55 ? 1 + (1 - distWorld / 55) * 0.22 : 1;
          const blipSize = (clamped ? 6.2 : 7.6) * proximityBoost;

          drawLandmarkGlyph(ctx, meta.type, sx, sy, blipSize, meta.color);

          if (!clamped && distWorld < 75 && cssSize >= 96) {
            labelQueue.push({
              x: sx,
              y: sy + blipSize + 7,
              text: meta.shortLabel,
              color: meta.color,
            });
          }
        }

        // Player's Own House icon (emerald/gold home pin, clamped to border when distant)
        {
          const dx = home.plotX - px;
          const dz = home.plotZ - pz;
          const distWorld = Math.hypot(dx, dz);
          const maxDrawRadius = radarRadius - 8;
          const rawDistPx = distWorld * scale;
          const drawDistPx = Math.min(rawDistPx, maxDrawRadius);
          const angle = Math.atan2(dz, dx);
          const hx = center + Math.cos(angle) * drawDistPx;
          const hy = center + Math.sin(angle) * drawDistPx;

          ctx.beginPath();
          ctx.arc(hx, hy, 7.2, 0, Math.PI * 2);
          ctx.fillStyle = '#16a34a';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#fde047';
          ctx.stroke();
          drawHouseGlyph(ctx, hx, hy, 5.2);
        }
      } else if (objective) {
        // GTA-style yellow/pink directional route line + objective triangle ONLY for active mission
        const dx = objective.x - px;
        const dz = objective.z - pz;
        const distWorld = Math.hypot(dx, dz);
        const maxDrawRadius = radarRadius - 9;
        const rawDistPx = distWorld * scale;
        const clamped = rawDistPx > maxDrawRadius;
        const drawDistPx = clamped ? maxDrawRadius : rawDistPx;
        const angle = Math.atan2(dz, dx);
        const mx = center + Math.cos(angle) * drawDistPx;
        const my = center + Math.sin(angle) * drawDistPx;

        // Subtle GTA route guide line from player center to mission objective
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(center, center);
        ctx.lineTo(mx, my);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.stroke();
        ctx.restore();

        const pulse = 0.65 + 0.35 * Math.sin(performance.now() * 0.009);
        ctx.beginPath();
        ctx.arc(mx, my, 8.5 + pulse * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.28 * pulse).toFixed(2)})`;
        ctx.fill();

        // Crisp yellow objective triangle
        ctx.save();
        ctx.translate(mx, my);
        if (clamped) {
          ctx.rotate(angle + Math.PI / 2);
        }
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(5.6, 5.2);
        ctx.lineTo(-5.6, 5.2);
        ctx.closePath();
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#422006';
        ctx.stroke();
        ctx.restore();
      }

      // Close landmark micro-labels
      if (labelQueue.length > 0) {
        ctx.font = '700 8px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const item of labelQueue) {
          if (item.y > cssSize - 10) continue;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
          const w = ctx.measureText(item.text).width + 6;
          ctx.fillRect(item.x - w / 2, item.y - 4.5, w, 9);
          ctx.fillStyle = item.color;
          ctx.fillText(item.text, item.x, item.y);
        }
      }

      // Centered GTA Player Directional Arrow (matching player rotY in world XZ)
      ctx.save();
      ctx.translate(center, center);
      const headingCanvas = Math.atan2(Math.sin(player.rotY), -Math.cos(player.rotY));
      ctx.rotate(headingCanvas);

      // Subtle forward view cone
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 17, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();

      // Crisp arrow chevron
      ctx.beginPath();
      ctx.moveTo(0, -7.2);
      ctx.lineTo(5.2, 5.8);
      ctx.lineTo(0, 2.8);
      ctx.lineTo(-5.2, 5.8);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Outer GTA radar ring border
      ctx.beginPath();
      ctx.arc(center, center, radarRadius, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(center, center, radarRadius - 1.5, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.stroke();

      animationId = window.requestAnimationFrame(renderFrame);
    };

    animationId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(animationId);
  }, [playerStateRef, remoteMapRef]);

  return (
    <div
      className="pointer-events-none relative shrink-0 select-none"
      aria-label="Village radar minimap"
    >
      <div className="relative flex items-center justify-center rounded-full bg-slate-950/85 p-0.5 shadow-xl ring-1 ring-white/15 md:backdrop-blur-md">
        <canvas
          ref={canvasRef}
          className="block h-[74px] w-[74px] rounded-full sm:h-[96px] sm:w-[96px]"
        />
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 rounded-full border border-white/25 bg-slate-950/95 px-1 py-px text-[8px] font-bold tracking-wider text-amber-300 shadow">
          N
        </span>
      </div>
    </div>
  );
}
