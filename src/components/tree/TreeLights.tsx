"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTreeBranchRadiusAtHeight } from "@/lib/tree/slot-layout";

export interface TreeLightsProps {
  readonly count?: number;
  readonly reducedMotion?: boolean;
}

const LIGHT_PALETTE = ["#ffe4a1", "#ffd269", "#fff4d6", "#ffbf5e"] as const;

export function TreeLights({ count = 96, reducedMotion = false }: TreeLightsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const lightsData = useMemo(() => {
    const items: Array<{
      x: number;
      y: number;
      z: number;
      phase: number;
      color: THREE.Color;
    }> = [];

    for (let i = 0; i < count; i += 1) {
      const t = i / Math.max(1, count - 1);
      const y = 0.68 + t * 4.08;
      const radius = getTreeBranchRadiusAtHeight(y) + 0.05;
      const angle = t * Math.PI * 12.5;
      items.push({
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius,
        phase: i * 0.71,
        color: new THREE.Color(LIGHT_PALETTE[i % LIGHT_PALETTE.length]),
      });
    }
    return items;
  }, [count]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }

    lightsData.forEach((light, i) => {
      dummy.position.set(light.x, light.y, light.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, light.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [dummy, lightsData]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh || reducedMotion) {
      return;
    }

    const t = clock.getElapsedTime();
    for (let i = 0; i < lightsData.length; i += 1) {
      const light = lightsData[i]!;
      const twinkle = 0.78 + 0.35 * Math.sin(t * 2.4 + light.phase);
      dummy.position.set(light.x, light.y, light.z);
      dummy.scale.setScalar(twinkle);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, lightsData.length]}>
      <sphereGeometry args={[0.042, 8, 8]} />
      <meshStandardMaterial
        color="#fff0c4"
        emissive="#ffcf6b"
        emissiveIntensity={1.65}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
