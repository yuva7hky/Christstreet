import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/gameConfig';
import { HOUSE_CATALOG } from '../../data/houseCatalog';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState, SampleResidentHouse } from '../../types/game';
import { HouseNameboard } from './HouseNameboard';

interface HousesInstancedProps {
  houses: SampleResidentHouse[];
  localResidentId?: string;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  nearRadius?: number;
  nameboardRadius?: number;
  nameboardLimit?: number;
}

function NearbyGLBHouse({
  house,
  isHeavy,
}: {
  house: SampleResidentHouse;
  isHeavy: boolean;
}) {
  const { plot } = house;
  const spec = HOUSE_CATALOG[plot.houseType] ?? HOUSE_CATALOG['cottage-house'];

  const isRow = spec.isRowHouse;
  const zOffset = isRow ? -1.4 : -0.8;

  const { scene } = useGLBAsset(spec.modelUrl, spec.targetHeight, {
    maxFootprintXZ: isRow ? undefined : spec.maxFootprintXZ,
    exactFootprintX: isRow ? 29.0 : undefined,
    exactFootprintZ: isRow ? 6.2 : undefined,
    castShadow: !isHeavy,
    receiveShadow: true,
  });

  if (!scene) return null;

  return (
    <group
      position={[plot.plotX, 0, plot.plotZ]}
      rotation={[0, plot.facingYaw, 0]}
    >
      <group position={[0, 0, zOffset]}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

/**
 * Renders ALL 419+ resident houses, snow-capped compound walls, open front gates,
 * gate pillars, signboard posts, and nearby @username nameboards.
 */
export function HousesInstanced({
  houses,
  localResidentId,
  playerStateRef,
  nearRadius = 46,
  nameboardRadius = 34,
  nameboardLimit = 16,
}: HousesInstancedProps) {
  const [nearbyHouseIds, setNearbyHouseIds] = useState<Set<string>>(() => new Set());
  const [nameboardHouseIds, setNameboardHouseIds] = useState<SampleResidentHouse[]>([]);

  const lastCheckPos = useRef<{ x: number; z: number; time: number }>({
    x: 9999,
    z: 9999,
    time: -10,
  });

  useFrame((state) => {
    const p = playerStateRef.current;
    const elapsed = state.clock.elapsedTime;
    const dx = p.x - lastCheckPos.current.x;
    const dz = p.z - lastCheckPos.current.z;
    if (dx * dx + dz * dz < 14 && elapsed - lastCheckPos.current.time < 0.85) {
      return;
    }

    lastCheckPos.current.x = p.x;
    lastCheckPos.current.z = p.z;
    lastCheckPos.current.time = elapsed;

    const scored: Array<{ house: SampleResidentHouse; distSq: number }> = [];
    const nextNearby = new Set<string>();
    const heavyR = Math.min(26, nearRadius - 8);
    const nameboardRadiusSq = nameboardRadius * nameboardRadius;

    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      const ddx = h.plot.plotX - p.x;
      const ddz = h.plot.plotZ - p.z;
      const distSq = ddx * ddx + ddz * ddz;
      const spec = HOUSE_CATALOG[h.plot.houseType];
      const maxR = spec?.heavyModel ? heavyR : nearRadius;

      if (distSq <= maxR * maxR) {
        nextNearby.add(h.houseId);
      }
      if (distSq <= nameboardRadiusSq) {
        scored.push({ house: h, distSq });
      }
    }

    scored.sort((a, b) => a.distSq - b.distSq);
    const topNameboards = scored.slice(0, nameboardLimit).map((s) => s.house);

    setNearbyHouseIds((prev) => {
      if (prev.size === nextNearby.size) {
        let same = true;
        for (const id of nextNearby) {
          if (!prev.has(id)) {
            same = false;
            break;
          }
        }
        if (same) return prev;
      }
      return nextNearby;
    });

    setNameboardHouseIds((prev) => {
      if (
        prev.length === topNameboards.length &&
        prev.every((h, idx) => h.houseId === topNameboards[idx].houseId)
      ) {
        return prev;
      }
      return topNameboards;
    });
  });

  const nearbyGLBHouses = useMemo(() => {
    const result: SampleResidentHouse[] = [];
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      if (h.plot.houseType === 'row-houses') {
        if (h.plot.rowHouseRole !== 'center') continue;
        const left = houses[i - 1];
        const right = houses[i + 1];
        if (
          nearbyHouseIds.has(h.houseId) ||
          (left && nearbyHouseIds.has(left.houseId)) ||
          (right && nearbyHouseIds.has(right.houseId))
        ) {
          result.push(h);
        }
      } else if (nearbyHouseIds.has(h.houseId)) {
        result.push(h);
      }
    }
    return result;
  }, [houses, nearbyHouseIds]);

  const yardRef = useRef<THREE.InstancedMesh>(null);
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const wallSnowRef = useRef<THREE.InstancedMesh>(null);
  const pillarRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);
  const proxyBodyRef = useRef<THREE.InstancedMesh>(null);
  const proxyRoofRef = useRef<THREE.InstancedMesh>(null);

  const count = houses.length;
  const cHalf = WORLD_CONFIG.compoundHalfSize; // 4.6

  // Populate static yard/wall/snowcap/pillar/post matrices whenever `houses` changes
  useEffect(() => {
    if (count === 0) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // 1. Yard snow pads
    if (yardRef.current) {
      for (let i = 0; i < count; i++) {
        const h = houses[i];
        dummy.position.set(h.plot.plotX, 0.015, h.plot.plotZ);
        dummy.rotation.set(0, h.plot.facingYaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        yardRef.current.setMatrixAt(i, dummy.matrix);
        color.set(h.residentId === localResidentId ? '#d8eeff' : '#e5f0fa');
        yardRef.current.setColorAt(i, color);
      }
      yardRef.current.instanceMatrix.needsUpdate = true;
      if (yardRef.current.instanceColor) yardRef.current.instanceColor.needsUpdate = true;
    }

    // 2. Compound Wall Segments + Top Snow Caps (5 per house, open front gate [-1.35, +1.35])
    if (wallRef.current || wallSnowRef.current) {
      const localWalls = [
        { x: 0, z: -cHalf, sx: cHalf * 2 + 0.28, sz: 0.28 },
        { x: -cHalf, z: 0, sx: 0.28, sz: cHalf * 2 + 0.28 },
        { x: cHalf, z: 0, sx: 0.28, sz: cHalf * 2 + 0.28 },
        { x: -2.975, z: cHalf, sx: 3.35, sz: 0.28 },
        { x: 2.975, z: cHalf, sx: 3.35, sz: 0.28 },
      ];

      let idx = 0;
      for (let i = 0; i < count; i++) {
        const { plotX, plotZ, facingYaw } = houses[i].plot;
        const cos = Math.cos(facingYaw);
        const sin = Math.sin(facingYaw);

        for (let w = 0; w < localWalls.length; w++) {
          const lw = localWalls[w];
          const wx = plotX + lw.x * cos + lw.z * sin;
          const wz = plotZ - lw.x * sin + lw.z * cos;

          if (wallRef.current) {
            dummy.position.set(wx, 0.52, wz);
            dummy.rotation.set(0, facingYaw, 0);
            dummy.scale.set(lw.sx, 1.04, lw.sz);
            dummy.updateMatrix();
            wallRef.current.setMatrixAt(idx, dummy.matrix);
          }

          if (wallSnowRef.current) {
            dummy.position.set(wx, 1.1, wz);
            dummy.rotation.set(0, facingYaw, 0);
            dummy.scale.set(lw.sx + 0.08, 0.14, lw.sz + 0.08);
            dummy.updateMatrix();
            wallSnowRef.current.setMatrixAt(idx, dummy.matrix);
          }

          idx++;
        }
      }
      if (wallRef.current) wallRef.current.instanceMatrix.needsUpdate = true;
      if (wallSnowRef.current) wallSnowRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Compound Gate & Corner Pillars (6 per house)
    if (pillarRef.current) {
      const localPillars = [
        { x: -cHalf, z: -cHalf },
        { x: cHalf, z: -cHalf },
        { x: -cHalf, z: cHalf },
        { x: cHalf, z: cHalf },
        { x: -1.35, z: cHalf },
        { x: 1.35, z: cHalf },
      ];

      let idx = 0;
      for (let i = 0; i < count; i++) {
        const { plotX, plotZ, facingYaw } = houses[i].plot;
        const cos = Math.cos(facingYaw);
        const sin = Math.sin(facingYaw);
        for (let p = 0; p < localPillars.length; p++) {
          const lp = localPillars[p];
          const wx = plotX + lp.x * cos + lp.z * sin;
          const wz = plotZ - lp.x * sin + lp.z * cos;
          dummy.position.set(wx, 0.68, wz);
          dummy.rotation.set(0, facingYaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pillarRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      pillarRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Signboard Posts (1 per house beside front gate)
    if (postRef.current) {
      for (let i = 0; i < count; i++) {
        const { plotX, plotZ, facingYaw } = houses[i].plot;
        const cos = Math.cos(facingYaw);
        const sin = Math.sin(facingYaw);
        const lx = -2.1;
        const lz = cHalf + 0.35;
        const wx = plotX + lx * cos + lz * sin;
        const wz = plotZ - lx * sin + lz * cos;
        dummy.position.set(wx, 0.72, wz);
        dummy.rotation.set(0, facingYaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postRef.current.setMatrixAt(i, dummy.matrix);
      }
      postRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [houses, count, cHalf, localResidentId]);

  // Update distant proxy cottages whenever nearbyHouseIds or count changes
  useEffect(() => {
    if (count === 0 || !proxyBodyRef.current || !proxyRoofRef.current) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const h = houses[i];
      const { plotX, plotZ, facingYaw, houseType, rowHouseRole } = h.plot;
      const spec = HOUSE_CATALOG[houseType];

      const isShownAsGLB =
        houseType === 'row-houses'
          ? (() => {
              const centerOffset =
                rowHouseRole === 'left' ? 1 : rowHouseRole === 'right' ? -1 : 0;
              const centerHouse = houses[i + centerOffset];
              return Boolean(centerHouse && nearbyHouseIds.has(centerHouse.houseId));
            })()
          : nearbyHouseIds.has(h.houseId);

      if (isShownAsGLB) {
        dummy.position.set(plotX, -30, plotZ);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        proxyBodyRef.current.setMatrixAt(i, dummy.matrix);
        proxyRoofRef.current.setMatrixAt(i, dummy.matrix);
      } else {
        const cos = Math.cos(facingYaw);
        const sin = Math.sin(facingYaw);
        const wz = plotZ - 0.8 * cos;
        const wx = plotX - 0.8 * sin;

        dummy.position.set(wx, 1.4, wz);
        dummy.rotation.set(0, facingYaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        proxyBodyRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(wx, 3.6, wz);
        dummy.rotation.set(0, facingYaw + Math.PI / 4, 0);
        dummy.updateMatrix();
        proxyRoofRef.current.setMatrixAt(i, dummy.matrix);
      }

      color.set(spec?.proxyWallColor ?? '#f6efe6');
      proxyBodyRef.current.setColorAt(i, color);
      color.set(spec?.proxyRoofColor ?? '#c62828');
      proxyRoofRef.current.setColorAt(i, color);
    }

    proxyBodyRef.current.instanceMatrix.needsUpdate = true;
    proxyRoofRef.current.instanceMatrix.needsUpdate = true;
    if (proxyBodyRef.current.instanceColor) proxyBodyRef.current.instanceColor.needsUpdate = true;
    if (proxyRoofRef.current.instanceColor) proxyRoofRef.current.instanceColor.needsUpdate = true;
  }, [houses, count, nearbyHouseIds]);

  const localHouse = useMemo(
    () => houses.find((h) => h.residentId === localResidentId) ?? null,
    [houses, localResidentId]
  );

  if (count === 0) return null;

  return (
    <group>
      {/* 1. Instanced Yard Snow Pads (keyed by count + frustumCulled=false) */}
      <instancedMesh
        ref={yardRef}
        key={`yard-${count}`}
        args={[undefined, undefined, count]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[cHalf * 2, 0.03, cHalf * 2]} />
        <meshStandardMaterial roughness={0.92} />
      </instancedMesh>

      {/* 2. Instanced Compound Perimeter Walls (always show timber walls + white snow caps) */}
      <instancedMesh
        ref={wallRef}
        key={`wall-${count}`}
        args={[undefined, undefined, count * 5]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#6d4c41" roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={wallSnowRef}
        key={`wall-snow-${count}`}
        args={[undefined, undefined, count * 5]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f4f8fb" roughness={0.88} />
      </instancedMesh>

      {/* 3. Instanced Compound Gate & Corner Pillars */}
      <instancedMesh
        ref={pillarRef}
        key={`pillar-${count}`}
        args={[undefined, undefined, count * 6]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.38, 1.36, 0.38]} />
        <meshStandardMaterial color="#c62828" roughness={0.7} />
      </instancedMesh>

      {/* 4. Instanced Nameboard Posts */}
      <instancedMesh
        ref={postRef}
        key={`post-${count}`}
        args={[undefined, undefined, count]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.18, 1.44, 0.18]} />
        <meshStandardMaterial color="#5d4037" roughness={0.85} />
      </instancedMesh>

      {/* 5. Distant Proxy Houses */}
      <instancedMesh
        ref={proxyBodyRef}
        key={`pbody-${count}`}
        args={[undefined, undefined, count]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[4.6, 2.8, 4.0]} />
        <meshStandardMaterial roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        ref={proxyRoofRef}
        key={`proof-${count}`}
        args={[undefined, undefined, count]}
        frustumCulled={false}
      >
        <coneGeometry args={[3.7, 2.0, 4]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>

      {/* 6. Real 3D GLB Houses near the player */}
      {nearbyGLBHouses.map((house) => {
        const spec = HOUSE_CATALOG[house.plot.houseType];
        return (
          <NearbyGLBHouse
            key={house.houseId}
            house={house}
            isHeavy={Boolean(spec?.heavyModel)}
          />
        );
      })}

      {/* 7. Nearby @username Nameboards */}
      {nameboardHouseIds.map((house) => {
        const { plotX, plotZ, facingYaw, plotId, houseStyle } = house.plot;
        return (
          <group
            key={`nb-${house.houseId}`}
            position={[plotX, 0, plotZ]}
            rotation={[0, facingYaw, 0]}
          >
            <HouseNameboard
              username={house.username}
              plotId={plotId}
              accentColor={houseStyle.trimColor}
            />
          </group>
        );
      })}

      {/* Home Spawn Marker Beacon for the Local Player's House */}
      {localHouse && (
        <group position={[localHouse.plot.spawnX, 0.05, localHouse.plot.spawnZ]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.6, 0.85, 24]} />
            <meshBasicMaterial color="#ffd54f" transparent opacity={0.8} />
          </mesh>
          <Text
            position={[0, 1.9, 0]}
            fontSize={0.28}
            color="#ffd54f"
            outlineWidth={0.03}
            outlineColor="#0b162c"
          >
            YOUR HOME
          </Text>
        </group>
      )}
    </group>
  );
}
