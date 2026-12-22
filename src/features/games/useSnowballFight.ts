import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { buildWorldColliders, resolveWorldCollision } from '../../game/physics/collision';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import { PHASE1_BOUNDS } from '../../game/physics/movement';
import type { PlayerRuntimeState, SampleResidentHouse } from '../../types/game';
import type {
  RemotePlayerRuntime,
  SnowballHitBroadcast,
  SnowballThrowBroadcast,
} from '../multiplayer/multiplayerTypes';
import {
  buySnowballPack,
  fetchSnowballAmmo,
  recordSnowballThrown,
  rewardSnowballPlayerHit,
} from './snowballCoinService';
import {
  INITIAL_PRACTICE_TARGETS,
  SNOWBALL_COST_COINS,
  SNOWBALL_GRAVITY,
  SNOWBALL_HIT_RADIUS,
  SNOWBALL_HIT_REWARD_COINS,
  SNOWBALL_SPEED,
  TOYMAKER_STALL_SPOT,
  type PracticeSnowTarget,
  type SnowballFlightState,
  type SnowballImpactBurst,
} from './snowballTypes';

export interface SnowballAimState {
  active: boolean;
  yawOffset: number;
  pitch: number; // launch elevation angle [0.16..0.92] rad
  arcPoints: Array<[number, number, number]>;
  landingX: number;
  landingY: number;
  landingZ: number;
  lockedTargetLabel: string | null;
}

interface UseSnowballFightOptions {
  channel: RealtimeChannel | null;
  residentId: string;
  username: string;
  houses: SampleResidentHouse[];
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  isRidingVehicle: boolean;
  isInHeistMission: boolean;
  coinsBalance: number;
  onBalanceChange: (nextBalance: number) => void;
  disabled?: boolean;
}

/**
 * Computes initial throw origin (character right hand) and ballistic velocity vector.
 */
export function computeSnowballLaunch(
  player: PlayerRuntimeState,
  yaw: number,
  pitch: number
) {
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const startX = player.x + sinY * 0.45 + rightX * 0.28;
  const startY = player.y + 1.38;
  const startZ = player.z + cosY * 0.45 + rightZ * 0.28;

  const horizSpeed = Math.cos(pitch) * SNOWBALL_SPEED;
  const vx = sinY * horizSpeed;
  const vy = Math.sin(pitch) * SNOWBALL_SPEED;
  const vz = cosY * horizSpeed;

  return { startX, startY, startZ, vx, vy, vz };
}

/**
 * Manages Snowball Shop purchases (-6 ChristCoins), Free-Fire ballistic arc aiming,
 * live 3D snowball projectiles, multiplayer Realtime sync, and +10 ChristCoins hit rewards.
 */
export function useSnowballFight({
  channel,
  residentId,
  username,
  houses,
  playerStateRef,
  remoteMapRef,
  isRidingVehicle,
  isInHeistMission,
  coinsBalance,
  onBalanceChange,
  disabled = false,
}: UseSnowballFightOptions) {
  const [snowballAmmo, setSnowballAmmo] = useState<number>(0);
  const [snowballEquipped, setSnowballEquipped] = useState<boolean>(false);
  const [nearToymakerStall, setNearToymakerStall] = useState<boolean>(false);
  const [buyingBusy, setBuyingBusy] = useState<boolean>(false);
  const [snowBanner, setSnowBanner] = useState<string | null>(null);
  const [lockedTargetName, setLockedTargetName] = useState<string | null>(null);
  const [frozenDamageActive, setFrozenDamageActive] = useState<boolean>(false);

  const ammoRef = useRef<number>(0);
  const equippedRef = useRef<boolean>(false);
  const flightsRef = useRef<SnowballFlightState[]>([]);
  const burstsRef = useRef<SnowballImpactBurst[]>([]);
  const targetsRef = useRef<PracticeSnowTarget[]>(
    INITIAL_PRACTICE_TARGETS.map((t) => ({ ...t }))
  );
  const aimRef = useRef<SnowballAimState>({
    active: false,
    yawOffset: 0,
    pitch: 0.36,
    arcPoints: [],
    landingX: 0,
    landingY: 0.05,
    landingZ: 0,
    lockedTargetLabel: null,
  });
  const bannerTimerRef = useRef<number | null>(null);
  const frozenTimerRef = useRef<number | null>(null);
  const lastLockNameRef = useRef<string | null>(null);

  ammoRef.current = snowballAmmo;
  equippedRef.current = snowballEquipped;

  const colliders = useMemo(() => buildWorldColliders(houses), [houses]);

  const showSnowBanner = useCallback((msg: string, ms = 2600) => {
    setSnowBanner(msg);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setSnowBanner(null);
      bannerTimerRef.current = null;
    }, ms);
  }, []);

  // Load persisted snowball count per resident
  useEffect(() => {
    let active = true;
    fetchSnowballAmmo(residentId).then((ammo) => {
      if (active) setSnowballAmmo(ammo);
    });
    return () => {
      active = false;
    };
  }, [residentId]);

  // Unequip cleanly if entering a heist or mounting a vehicle
  useEffect(() => {
    if (isInHeistMission || isRidingVehicle || snowballAmmo <= 0) {
      if (snowballEquipped) {
        setSnowballEquipped(false);
        aimRef.current.active = false;
      }
    }
  }, [isInHeistMission, isRidingVehicle, snowballAmmo, snowballEquipped]);

  const toggleEquipSnowball = useCallback(() => {
    if (disabled || isInHeistMission || isRidingVehicle) return;
    if (ammoRef.current <= 0) {
      showSnowBanner('No snowballs! Visit Elf Toymaker at NE Snow Meadow (6 Coins).');
      return;
    }
    setSnowballEquipped((prev) => {
      const next = !prev;
      aimRef.current.yawOffset = 0;
      aimRef.current.pitch = 0.36;
      aimRef.current.active = next;
      return next;
    });
  }, [disabled, isInHeistMission, isRidingVehicle, showSnowBanner]);

  const unequipSnowball = useCallback(() => {
    setSnowballEquipped(false);
    aimRef.current.active = false;
    aimRef.current.yawOffset = 0;
    setLockedTargetName(null);
  }, []);

  const handleBuySnowball = useCallback(
    async (count = 1) => {
      if (buyingBusy || disabled) return;
      setBuyingBusy(true);
      try {
        const res = await buySnowballPack(residentId, count);
        onBalanceChange(res.balance);
        setSnowballAmmo(res.ammo);
        if (!res.ok) {
          showSnowBanner(
            res.error ??
              `Need ${SNOWBALL_COST_COINS * count} ChristCoins! Complete Santa's Gift Heist (+150) first.`,
            3200
          );
          return;
        }
        showSnowBanner(`Bought ${count} Snowball${count > 1 ? 's' : ''} (-${res.spent} Coins)! Tap aim & throw!`);
        if (!isRidingVehicle && !isInHeistMission) {
          setSnowballEquipped(true);
          aimRef.current.active = true;
          aimRef.current.yawOffset = 0;
          aimRef.current.pitch = 0.36;
        }
      } finally {
        setBuyingBusy(false);
      }
    },
    [
      buyingBusy,
      disabled,
      isInHeistMission,
      isRidingVehicle,
      onBalanceChange,
      residentId,
      showSnowBanner,
    ]
  );

  const throwEquippedSnowball = useCallback(() => {
    if (disabled || !equippedRef.current || ammoRef.current <= 0) return false;
    const p = playerStateRef.current;
    const aim = aimRef.current;
    const throwYaw = p.rotY + aim.yawOffset;

    // Face the throw direction cleanly
    p.rotY = throwYaw;
    aim.yawOffset = 0;

    const launch = computeSnowballLaunch(p, throwYaw, aim.pitch);
    const id = `sb-${residentId.slice(0, 6)}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const flight: SnowballFlightState = {
      id,
      shooterId: residentId,
      shooterUsername: username,
      ...launch,
      elapsed: 0,
      isLocal: true,
      hitResolved: false,
    };
    flightsRef.current.push(flight);

    const nextLocalAmmo = Math.max(0, ammoRef.current - 1);
    setSnowballAmmo(nextLocalAmmo);
    if (nextLocalAmmo <= 0) {
      setSnowballEquipped(false);
      aim.active = false;
    }
    void recordSnowballThrown(residentId).then((syncedAmmo) => {
      setSnowballAmmo(syncedAmmo);
    });

    // Brief throw reaction
    p.emoteKind = 'wave';
    p.emoteTimer = 0.4;

    if (channel) {
      const payload: SnowballThrowBroadcast = {
        id,
        shooterId: residentId,
        shooterUsername: username,
        ...launch,
        ts: Date.now(),
      };
      channel
        .send({
          type: 'broadcast',
          event: 'snowball_throw',
          payload,
        })
        .catch(() => {});
    }

    return true;
  }, [channel, disabled, playerStateRef, residentId, username]);

  // Listen for remote players' snowballs and snowball hits on Supabase Realtime
  useEffect(() => {
    if (!channel) return;

    channel.on('broadcast', { event: 'snowball_throw' }, (msg) => {
      const b = msg.payload as SnowballThrowBroadcast | undefined;
      if (!b || b.shooterId === residentId || isInHeistMission) return;
      flightsRef.current.push({
        id: b.id,
        shooterId: b.shooterId,
        shooterUsername: b.shooterUsername,
        startX: b.startX,
        startY: b.startY,
        startZ: b.startZ,
        vx: b.vx,
        vy: b.vy,
        vz: b.vz,
        elapsed: 0,
        isLocal: false,
        hitResolved: false,
      });
    });

    channel.on('broadcast', { event: 'snowball_hit' }, (msg) => {
      const h = msg.payload as SnowballHitBroadcast | undefined;
      if (!h || isInHeistMission) return;
      burstsRef.current.push({
        id: `burst-${h.hitKey}`,
        x: h.x,
        y: h.y,
        z: h.z,
        isPlayerHit: true,
        age: 0,
      });
      if (h.targetId === residentId) {
        showSnowBanner(`❄️ FROZEN HIT BY @${h.shooterUsername}!`, 2400);
        setFrozenDamageActive(true);
        if (frozenTimerRef.current !== null) {
          window.clearTimeout(frozenTimerRef.current);
        }
        frozenTimerRef.current = window.setTimeout(() => {
          setFrozenDamageActive(false);
          frozenTimerRef.current = null;
        }, 2100);
      }
    });
  }, [channel, isInHeistMission, residentId, showSnowBanner]);

  // Bind 'E' at Toymaker Stall + 'Q' toggle equip + 'F' throw on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || disabled || isInHeistMission) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'KeyE' && nearToymakerStall) {
        void handleBuySnowball(1);
      } else if (e.code === 'KeyQ') {
        toggleEquipSnowball();
      } else if (e.code === 'KeyF' && equippedRef.current) {
        throwEquippedSnowball();
      } else if (e.code === 'Escape' && equippedRef.current) {
        unequipSnowball();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    disabled,
    handleBuySnowball,
    isInHeistMission,
    nearToymakerStall,
    throwEquippedSnowball,
    toggleEquipSnowball,
    unequipSnowball,
  ]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (frozenTimerRef.current !== null) {
        window.clearTimeout(frozenTimerRef.current);
      }
    };
  }, []);

  /**
   * Advances trajectory preview, flying snowballs, hit validation (+10 ChristCoins), and impact splashes.
   */
  const stepSnowballFrame = useCallback(
    (dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      const p = playerStateRef.current;

      // 1. Check proximity to Toymaker Stall
      if (!isInHeistMission) {
        const distStall = Math.hypot(p.x - TOYMAKER_STALL_SPOT.x, p.z - TOYMAKER_STALL_SPOT.z);
        const isNear = distStall <= TOYMAKER_STALL_SPOT.triggerRadius;
        if (isNear !== nearToymakerStall) {
          setNearToymakerStall(isNear);
        }
      } else if (nearToymakerStall) {
        setNearToymakerStall(false);
      }

      // 2. Sample live Free-Fire Ballistic Arc when equipped
      const aim = aimRef.current;
      if (equippedRef.current && !isInHeistMission) {
        aim.active = true;
        const throwYaw = p.rotY + aim.yawOffset;
        const launch = computeSnowballLaunch(p, throwYaw, aim.pitch);
        const pts: Array<[number, number, number]> = [];
        let endX = launch.startX;
        let endY = launch.startY;
        let endZ = launch.startZ;
        let targetHitLabel: string | null = null;

        for (let i = 0; i <= 32; i++) {
          const t = i * 0.055;
          const x = launch.startX + launch.vx * t;
          const y = launch.startY + launch.vy * t - 0.5 * SNOWBALL_GRAVITY * t * t;
          const z = launch.startZ + launch.vz * t;
          pts.push([x, Math.max(0.05, y), z]);

          if (i > 2) {
            // Check remote online player capsule lock
            for (const remote of remoteMapRef.current.values()) {
              const distXZ = Math.hypot(x - remote.currentX, z - remote.currentZ);
              if (
                distXZ <= SNOWBALL_HIT_RADIUS &&
                y >= remote.currentY - 0.1 &&
                y <= remote.currentY + 1.85
              ) {
                endX = remote.currentX;
                endY = y;
                endZ = remote.currentZ;
                targetHitLabel = `@${remote.username}`;
                break;
              }
            }
            if (targetHitLabel) break;

            // Check arena Practice Target lock
            for (const dummy of targetsRef.current) {
              const distXZ = Math.hypot(x - dummy.x, z - dummy.z);
              if (distXZ <= 0.95 && y >= 0 && y <= 1.9) {
                endX = dummy.x;
                endY = y;
                endZ = dummy.z;
                targetHitLabel = dummy.label;
                break;
              }
            }
            if (targetHitLabel) break;

            // Check solid building/stall/cover box intersection
            const res = resolveWorldCollision(x, z, 0.22, colliders, PHASE1_BOUNDS);
            if (Math.hypot(res.x - x, res.z - z) > 0.08 && y < 2.4) {
              endX = x;
              endY = y;
              endZ = z;
              break;
            }
          }

          const groundY = getGroundSurfaceAt(x, z).groundY;
          if (y <= groundY + 0.06) {
            endX = x;
            endY = groundY + 0.06;
            endZ = z;
            break;
          }
          endX = x;
          endY = y;
          endZ = z;
        }

        aim.arcPoints = pts;
        aim.landingX = endX;
        aim.landingY = endY;
        aim.landingZ = endZ;
        aim.lockedTargetLabel = targetHitLabel;
        if (targetHitLabel !== lastLockNameRef.current) {
          lastLockNameRef.current = targetHitLabel;
          setLockedTargetName(targetHitLabel);
        }
      } else {
        aim.active = false;
        if (lastLockNameRef.current !== null) {
          lastLockNameRef.current = null;
          setLockedTargetName(null);
        }
      }

      // 3. Step active flying snowballs
      const flights = flightsRef.current;
      const bursts = burstsRef.current;

      for (let i = flights.length - 1; i >= 0; i--) {
        const sb = flights[i];
        sb.elapsed += clampedDt;
        const t = sb.elapsed;
        const x = sb.startX + sb.vx * t;
        const y = sb.startY + sb.vy * t - 0.5 * SNOWBALL_GRAVITY * t * t;
        const z = sb.startZ + sb.vz * t;

        let collided = false;

        if (sb.isLocal && !sb.hitResolved && !isInHeistMission) {
          // Check hits against live online remote players (+10 ChristCoins!)
          for (const remote of remoteMapRef.current.values()) {
            const distXZ = Math.hypot(x - remote.currentX, z - remote.currentZ);
            if (
              distXZ <= SNOWBALL_HIT_RADIUS &&
              y >= remote.currentY - 0.15 &&
              y <= remote.currentY + 1.95
            ) {
              sb.hitResolved = true;
              collided = true;
              bursts.push({
                id: `hit-${sb.id}`,
                x,
                y: Math.max(0.6, y),
                z,
                isPlayerHit: true,
                age: 0,
              });

              const hitKey = sb.id;
              showSnowBanner(
                `🎯 DIRECT HIT @${remote.username}! +${SNOWBALL_HIT_REWARD_COINS} CHRISTCOINS!`,
                3200
              );

              if (channel) {
                const hitPayload: SnowballHitBroadcast = {
                  hitKey,
                  shooterId: residentId,
                  shooterUsername: username,
                  targetId: remote.residentId,
                  targetUsername: remote.username,
                  x,
                  y,
                  z,
                  ts: Date.now(),
                };
                channel
                  .send({ type: 'broadcast', event: 'snowball_hit', payload: hitPayload })
                  .catch(() => {});
              }

              void rewardSnowballPlayerHit(residentId, remote.residentId, hitKey).then((res) => {
                if (res.ok) {
                  onBalanceChange(res.balance);
                }
              });
              break;
            }
          }

          // Check hits against Practice Snowman Targets inside the arena
          if (!collided) {
            for (const dummy of targetsRef.current) {
              const distXZ = Math.hypot(x - dummy.x, z - dummy.z);
              if (distXZ <= 0.95 && y >= 0 && y <= 1.95) {
                sb.hitResolved = true;
                collided = true;
                dummy.hitFlashTimer = 0.8;
                bursts.push({
                  id: `dummy-${sb.id}`,
                  x,
                  y: Math.max(0.8, y),
                  z,
                  isPlayerHit: true,
                  age: 0,
                });
                showSnowBanner(
                  '☃️ Practice Hit! Hit an online player to earn +10 ChristCoins!',
                  2600
                );
                break;
              }
            }
          }
        }

        // Obstacle or snow impact
        if (!collided) {
          const res = resolveWorldCollision(x, z, 0.22, colliders, PHASE1_BOUNDS);
          const groundY = getGroundSurfaceAt(x, z).groundY;
          if (
            (Math.hypot(res.x - x, res.z - z) > 0.08 && y < 2.4) ||
            y <= groundY + 0.05 ||
            t > 3.5
          ) {
            collided = true;
            bursts.push({
              id: `splat-${sb.id}`,
              x,
              y: Math.max(groundY + 0.12, y),
              z,
              isPlayerHit: false,
              age: 0,
            });
          }
        }

        if (collided) {
          flights.splice(i, 1);
        }
      }

      // Update bursts & practice dummy wobbles
      for (let i = bursts.length - 1; i >= 0; i--) {
        bursts[i].age += clampedDt;
        if (bursts[i].age > 0.55) {
          bursts.splice(i, 1);
        }
      }
      for (const dummy of targetsRef.current) {
        if (dummy.hitFlashTimer > 0) {
          dummy.hitFlashTimer = Math.max(0, dummy.hitFlashTimer - clampedDt);
        }
      }
    },
    [
      channel,
      colliders,
      isInHeistMission,
      nearToymakerStall,
      onBalanceChange,
      playerStateRef,
      remoteMapRef,
      residentId,
      showSnowBanner,
      username,
    ]
  );

  return {
    snowballAmmo,
    snowballEquipped,
    nearToymakerStall,
    buyingBusy,
    snowBanner,
    lockedTargetName,
    frozenDamageActive,
    coinsBalance,
    aimRef,
    flightsRef,
    burstsRef,
    targetsRef,
    toggleEquipSnowball,
    unequipSnowball,
    handleBuySnowball,
    throwEquippedSnowball,
    stepSnowballFrame,
  };
}
