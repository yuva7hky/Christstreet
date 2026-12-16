import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CHARACTER_OUTFITS,
  getCharacterOutfitById,
  getRandomCharacterOutfit,
} from '../../data/characterOutfits';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useGLBAsset } from '../../lib/assetLoader';

interface AvatarCustomizerProps {
  open: boolean;
  selectedOutfitId: string;
  onSelectOutfit: (outfitId: string) => void;
  onClose: () => void;
}

function LiveAvatarPreviewMesh({ modelUrl }: { modelUrl: string }) {
  const { scene, animations } = useGLBAsset(modelUrl, 1.65, { castShadow: false });
  const spinRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useEffect(() => {
    if (!scene) return;
    const mixer = new THREE.AnimationMixer(scene);
    const idleClip =
      animations.find((c) => c.name.toLowerCase() === 'idle') ?? animations[0];
    if (idleClip) {
      mixer.clipAction(idleClip).reset().play();
    }
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
    };
  }, [scene, animations]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    mixerRef.current?.update(dt);
    if (spinRef.current) {
      spinRef.current.rotation.y += dt * 0.75;
    }
  });

  if (!scene) return null;

  return (
    <group ref={spinRef} position={[0, -0.82, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/**
 * Responsive 2-column character outfit panel:
 * - Left: Live rotating 3D GLB Avatar Preview reflecting the selected outfit
 * - Right: Scrollable outfit list + Random / Wear controls sized cleanly for mobile landscape
 */
export function AvatarCustomizer({
  open,
  selectedOutfitId,
  onSelectOutfit,
  onClose,
}: AvatarCustomizerProps) {
  const activeOutfit = getCharacterOutfitById(selectedOutfitId);

  return (
    <Modal
      open={open}
      title="Customize Your Character Outfit"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-[145px_1fr] items-stretch gap-3 sm:grid-cols-[210px_1fr]">
        {/* Left: Live 3D Character Preview */}
        <div className="relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-2xl border border-amber-300/30 bg-gradient-to-b from-[#112349] to-[#070f21] sm:min-h-[250px]">
          <div className="relative flex-1">
            {open && (
              <Canvas
                dpr={[1, 1.5]}
                camera={{ position: [0, 0.2, 2.55], fov: 38 }}
                gl={{ alpha: true, antialias: true }}
              >
                <ambientLight intensity={0.95} />
                <directionalLight position={[2, 4, 3]} intensity={1.35} color="#fff7e6" />
                <directionalLight position={[-2, 1, -2]} intensity={0.45} color="#9bb8ff" />
                <Suspense fallback={null}>
                  <LiveAvatarPreviewMesh modelUrl={activeOutfit.modelUrl} />
                </Suspense>
              </Canvas>
            )}
          </div>
          <div className="border-t border-white/10 bg-[#060d1d]/85 px-2.5 py-2 text-center">
            <div className="truncate text-xs font-bold text-amber-300">
              {activeOutfit.name}
            </div>
            <div className="truncate text-[10px] text-slate-300">{activeOutfit.tag}</div>
          </div>
        </div>

        {/* Right: Outfit Choices & Actions */}
        <div className="flex min-w-0 flex-col justify-between gap-2.5">
          <p className="hidden text-xs text-slate-300 sm:block">
            Tap any outfit on the right to preview it live on your 3D character!
          </p>

          <div className="grid max-h-[170px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:max-h-[205px] sm:grid-cols-2 sm:gap-2">
            {CHARACTER_OUTFITS.map((outfit) => {
              const isSelected = outfit.id === selectedOutfitId;
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() => onSelectOutfit(outfit.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                    isSelected
                      ? 'border-amber-300 bg-amber-400/15 shadow-md'
                      : 'border-white/10 bg-[#132347]/70 hover:border-white/30 hover:bg-[#1a2f5e]'
                  }`}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25 text-xs shadow"
                    style={{ backgroundColor: outfit.accentColor }}
                  >
                    {isSelected ? '✓' : '🧥'}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">
                      {outfit.name}
                    </div>
                    <div className="truncate text-[10px] text-amber-200/90">
                      {outfit.tag}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onSelectOutfit(getRandomCharacterOutfit().id)}
            >
              🎲 Random
            </Button>
            <Button size="sm" variant="primary" onClick={onClose}>
              Wear Outfit
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
