"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface FallingSnowProps {
  readonly count?: number;
  readonly reducedMotion?: boolean;
}

export function FallingSnow({ count = 240, reducedMotion = false }: FallingSnowProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);

    // Deterministic pseudo-random snowfield so hydration/renders are consistent
    let seed = 12252026;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (nextRand() - 0.5) * 16;
      pos[i * 3 + 1] = nextRand() * 9.5;
      pos[i * 3 + 2] = (nextRand() - 0.5) * 16;
      spd[i] = 0.32 + nextRand() * 0.45;
    }

    return { positions: pos, speeds: spd };
  }, [count]);

  useFrame((state, delta) => {
    if (!pointsRef.current || reducedMotion) {
      return;
    }

    const geom = pointsRef.current.geometry;
    const positionAttr = geom.getAttribute("position") as THREE.BufferAttribute;
    const array = positionAttr.array as Float32Array;
    const elapsed = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < count; i += 1) {
      const idx = i * 3;
      const fallSpeed = speeds[i] ?? 0.4;
      let y = (array[idx + 1] ?? 0) - fallSpeed * dt;
      if (y < -0.2) {
        y = 9.2;
      }
      array[idx + 1] = y;
      array[idx] = (array[idx] ?? 0) + Math.sin(elapsed * 0.5 + i) * 0.003;
    }
    positionAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#eef6ff"
        size={0.075}
        sizeAttenuation
        transparent
        opacity={0.78}
        depthWrite={false}
      />
    </points>
  );
}
