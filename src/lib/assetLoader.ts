import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';

const gltfPromiseCache = new Map<string, Promise<GLTF>>();
let sharedKtx2Loader: KTX2Loader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;

// Stagger simultaneous GLB network+decode jobs so mobile frames never stall on startup
const MAX_CONCURRENT_LOADS = 2;
let activeLoadCount = 0;
const loadWaitQueue: Array<() => void> = [];

function acquireLoadSlot(): Promise<void> {
  if (activeLoadCount < MAX_CONCURRENT_LOADS) {
    activeLoadCount++;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    loadWaitQueue.push(() => {
      activeLoadCount++;
      resolve();
    });
  });
}

function releaseLoadSlot(): void {
  activeLoadCount = Math.max(0, activeLoadCount - 1);
  const next = loadWaitQueue.shift();
  if (next) next();
}

function getConfiguredLoader(renderer: THREE.WebGLRenderer): GLTFLoader {
  if (!sharedKtx2Loader) {
    sharedKtx2Loader = new KTX2Loader();
    sharedKtx2Loader.setTranscoderPath('/basis/');
  }
  sharedKtx2Loader.detectSupport(renderer);

  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
    sharedGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    sharedGltfLoader.setKTX2Loader(sharedKtx2Loader);
  }

  return sharedGltfLoader;
}

/**
 * Loads and caches a GLB asset with staggered concurrency + Meshopt/KTX2 decoding.
 */
export function loadGLBAsset(
  url: string,
  renderer: THREE.WebGLRenderer
): Promise<GLTF> {
  const existing = gltfPromiseCache.get(url);
  if (existing) return existing;

  const loader = getConfiguredLoader(renderer);
  const promise = acquireLoadSlot().then(
    () =>
      new Promise<GLTF>((resolve, reject) => {
        loader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (!mesh.isMesh) return;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const mat of mats) {
                const std = mat as THREE.MeshStandardMaterial;
                if (std) {
                  if (std.map) {
                    std.map.anisotropy = 1;
                  }
                  // Prevent dark black PBR reflections in scenes without an IBL environment map
                  if (typeof std.metalness === 'number' && std.metalness > 0.15) {
                    std.metalness = 0.15;
                  }
                }
              }
            });
            releaseLoadSlot();
            resolve(gltf);
          },
          undefined,
          (err) => {
            releaseLoadSlot();
            gltfPromiseCache.delete(url);
            reject(err);
          }
        );
      })
  );

  gltfPromiseCache.set(url, promise);
  return promise;
}

export interface NormalizeOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  maxFootprintXZ?: number;
  exactFootprintX?: number;
  exactFootprintZ?: number;
}

/**
 * Computes uniform or fitted scale & ground-centering transform for a loaded GLTF scene.
 */
export function computeNormalizedTransform(
  sourceScene: THREE.Object3D,
  targetHeight: number,
  options?: NormalizeOptions
): { scaleX: number; scaleY: number; scaleZ: number; posX: number; posY: number; posZ: number } {
  sourceScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sourceScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let scaleY = size.y > 1e-4 && targetHeight > 0 ? targetHeight / size.y : 1;
  let scaleX = scaleY;
  let scaleZ = scaleY;

  if (options?.exactFootprintX && size.x > 1e-4) {
    scaleX = options.exactFootprintX / size.x;
  }
  if (options?.exactFootprintZ && size.z > 1e-4) {
    scaleZ = options.exactFootprintZ / size.z;
  }

  if (options?.maxFootprintXZ && !options.exactFootprintX && !options.exactFootprintZ) {
    const maxHoriz = Math.max(size.x * scaleX, size.z * scaleZ);
    if (maxHoriz > options.maxFootprintXZ) {
      const clampFactor = options.maxFootprintXZ / maxHoriz;
      scaleX *= clampFactor;
      scaleY *= clampFactor;
      scaleZ *= clampFactor;
    }
  }

  return {
    scaleX,
    scaleY,
    scaleZ,
    posX: -center.x * scaleX,
    posY: -box.min.y * scaleY,
    posZ: -center.z * scaleZ,
  };
}

/**
 * Clones a loaded GLTF scene safely (preserving SkinnedMesh bone bindings),
 * scales to `targetHeight` (clamped to `maxFootprintXZ` if set), and grounds at y = 0.
 */
export function cloneNormalizedGLB(
  sourceScene: THREE.Object3D,
  targetHeight: number,
  options?: NormalizeOptions
): THREE.Group {
  const cloned = cloneSkinnedScene(sourceScene);
  const wrapper = new THREE.Group();
  wrapper.add(cloned);

  const t = computeNormalizedTransform(cloned, targetHeight, options);
  cloned.scale.multiply(new THREE.Vector3(t.scaleX, t.scaleY, t.scaleZ));
  cloned.position.set(t.posX, t.posY, t.posZ);

  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;

  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
    }
  });

  return wrapper;
}

export interface InstancedMeshPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  localMatrix: THREE.Matrix4;
}

/**
 * Extracts normalized sub-meshes + baked local transforms from a static GLTF scene
 * for high-performance GPU InstancedMesh rendering.
 */
export function extractInstancedParts(
  sourceScene: THREE.Object3D,
  targetHeight: number,
  options?: NormalizeOptions
): InstancedMeshPart[] {
  const t = computeNormalizedTransform(sourceScene, targetHeight, options);
  const rootTransform = new THREE.Matrix4().compose(
    new THREE.Vector3(t.posX, t.posY, t.posZ),
    new THREE.Quaternion(),
    new THREE.Vector3(t.scaleX, t.scaleY, t.scaleZ)
  );

  sourceScene.updateMatrixWorld(true);
  const rootInverse = new THREE.Matrix4().copy(sourceScene.matrixWorld).invert();
  const parts: InstancedMeshPart[] = [];

  sourceScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const rel = new THREE.Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
      const localMatrix = new THREE.Matrix4().multiplyMatrices(rootTransform, rel);
      parts.push({
        geometry: mesh.geometry,
        material: mesh.material,
        localMatrix,
      });
    }
  });

  return parts;
}

export interface LoadedGLBState {
  scene: THREE.Group | null;
  rawScene: THREE.Object3D | null;
  animations: THREE.AnimationClip[];
  loading: boolean;
  error: unknown;
}

/**
 * React hook that loads, clones, and normalizes a GLB model without blocking Suspense.
 */
export function useGLBAsset(
  url: string,
  targetHeight: number,
  options?: NormalizeOptions
): LoadedGLBState {
  const renderer = useThree((state) => state.gl);
  const [gltf, setGltf] = useState<GLTF | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    loadGLBAsset(url, renderer)
      .then((loaded) => {
        if (!cancelled) {
          setGltf(loaded);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(`[assetLoader] Failed to load ${url}:`, err);
          setError(err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url, renderer]);

  const clonedScene = useMemo(() => {
    if (!gltf) return null;
    return cloneNormalizedGLB(gltf.scene, targetHeight, options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, targetHeight, options?.maxFootprintXZ, options?.exactFootprintX, options?.exactFootprintZ]);

  return {
    scene: clonedScene,
    rawScene: gltf?.scene ?? null,
    animations: gltf?.animations ?? [],
    loading: !gltf && !error,
    error,
  };
}
