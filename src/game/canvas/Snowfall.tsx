import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface SnowfallProps {
  count: number;
  playerStateRef: React.MutableRefObject<{ x: number; z: number }>;
}

const SNOW_AREA = 68;
const SNOW_HEIGHT = 24;

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uCenterXZ;
  uniform float uArea;
  uniform float uHeight;
  uniform float uPixelRatio;

  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;
  attribute float aSway;

  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    // Vertical wrap
    float y = mod(position.y - uTime * aSpeed, uHeight);
    if (y < 0.0) y += uHeight;

    // Gentle dual-frequency winter wind swirl
    float swirlX = sin(uTime * 0.75 + aPhase) * aSway + sin(uTime * 0.25 + position.z * 0.15) * 0.9;
    float swirlZ = cos(uTime * 0.65 + aPhase * 1.3) * aSway + cos(uTime * 0.22 + position.x * 0.15) * 0.7;

    // Horizontal wrap centered on active player
    float halfArea = uArea * 0.5;
    float relX = mod((position.x + swirlX) - uCenterXZ.x + halfArea, uArea) - halfArea;
    float relZ = mod((position.z + swirlZ) - uCenterXZ.y + halfArea, uArea) - halfArea;

    vec3 worldPos = vec3(uCenterXZ.x + relX, y, uCenterXZ.y + relZ);
    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Perspective point attenuation
    gl_PointSize = clamp((aSize * uPixelRatio * 180.0) / max(-mvPosition.z, 1.0), 1.5, 22.0);

    // Smooth fade near sky top and snow ground
    float topFade = smoothstep(uHeight, uHeight - 3.5, y);
    float bottomFade = smoothstep(0.0, 0.9, y);
    vAlpha = topFade * bottomFade;
    vTwinkle = 0.75 + 0.25 * sin(uTime * 2.4 + aPhase * 3.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    // Soft glowing snowflake core + delicate outer halo
    float core = smoothstep(0.5, 0.08, dist);
    float sparkle = smoothstep(0.24, 0.0, dist) * 0.35;
    float alpha = (core * 0.85 + sparkle) * vAlpha * vTwinkle;

    vec3 snowColor = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 1.0, 1.0), core);
    gl_FragColor = vec4(snowColor, alpha);
  }
`;

/**
 * Enhanced GPU shader snowfall with swirling wind drift, soft glowing flakes,
 * vertical fade, and zero per-frame CPU particle updates.
 */
export function Snowfall({ count, playerStateRef }: SnowfallProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const { positions, speeds, phases, sizes, sways } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const phs = new Float32Array(count);
    const sz = new Float32Array(count);
    const swy = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * SNOW_AREA;
      pos[i * 3 + 1] = Math.random() * SNOW_HEIGHT;
      pos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_AREA;
      spd[i] = 1.3 + Math.random() * 2.1;
      phs[i] = Math.random() * Math.PI * 2;
      // Mix of fine distant flakes and soft larger foreground flakes
      sz[i] = 0.45 + Math.pow(Math.random(), 1.6) * 1.15;
      swy[i] = 0.45 + Math.random() * 1.1;
    }

    return {
      positions: pos,
      speeds: spd,
      phases: phs,
      sizes: sz,
      sways: swy,
    };
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCenterXZ: { value: new THREE.Vector2(0, 0) },
      uArea: { value: SNOW_AREA },
      uHeight: { value: SNOW_HEIGHT },
      uPixelRatio: {
        value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1,
      },
    }),
    []
  );

  useEffect(() => {
    const mat = materialRef.current;
    return () => {
      mat?.dispose();
    };
  }, []);

  useFrame((state) => {
    const mat = materialRef.current;
    if (!mat) return;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uCenterXZ.value.set(
      playerStateRef.current.x,
      playerStateRef.current.z
    );
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSpeed" args={[speeds, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aSway" args={[sways, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
