import { Stars } from '@react-three/drei';

/**
 * Night sky backdrop, spacious open-world winter fog, and crisp starfield.
 */
export function WorldEnvironment() {
  return (
    <>
      <color attach="background" args={['#0b162c']} />
      <fog attach="fog" args={['#0b162c', 75, 195]} />
      <Stars radius={360} depth={80} count={1400} factor={3.2} saturation={0.2} fade speed={0.4} />
    </>
  );
}
