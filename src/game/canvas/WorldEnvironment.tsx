import { Stars } from '@react-three/drei';

interface WorldEnvironmentProps {
  fogNear?: number;
  fogFar?: number;
  starCount?: number;
}

/**
 * Night sky backdrop, spacious open-world winter fog, and crisp starfield.
 */
export function WorldEnvironment({
  fogNear = 75,
  fogFar = 185,
  starCount = 950,
}: WorldEnvironmentProps) {
  return (
    <>
      <color attach="background" args={['#0b162c']} />
      <fog attach="fog" args={['#0b162c', fogNear, fogFar]} />
      <Stars
        radius={360}
        depth={80}
        count={starCount}
        factor={3.2}
        saturation={0.2}
        fade
        speed={0.4}
      />
    </>
  );
}
