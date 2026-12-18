"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface ChristmasTreeProps {
  readonly reducedMotion?: boolean;
}

interface FoliageTier {
  readonly y: number;
  readonly radius: number;
  readonly height: number;
  readonly color: string;
}

const FOLIAGE_TIERS: readonly FoliageTier[] = [
  { y: 1.25, radius: 2.02, height: 1.65, color: "#0b3d2e" },
  { y: 2.05, radius: 1.72, height: 1.52, color: "#0e4936" },
  { y: 2.8, radius: 1.42, height: 1.42, color: "#11533d" },
  { y: 3.48, radius: 1.12, height: 1.28, color: "#145d44" },
  { y: 4.08, radius: 0.82, height: 1.12, color: "#17674b" },
  { y: 4.58, radius: 0.5, height: 0.92, color: "#1a7152" },
];

export function ChristmasTree({ reducedMotion = false }: ChristmasTreeProps) {
  const starRef = useRef<THREE.Group>(null);

  const starGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 0.34;
    const innerRadius = 0.14;
    for (let i = 0; i < points * 2; i += 1) {
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (i * Math.PI) / points + Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) {
        shape.moveTo(x, y);
      } else {
        shape.lineTo(x, y);
      }
    }
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
  }, []);

  useEffect(() => {
    return () => {
      starGeometry.dispose();
    };
  }, [starGeometry]);

  useFrame(({ clock }) => {
    if (!starRef.current || reducedMotion) {
      return;
    }
    const t = clock.getElapsedTime();
    starRef.current.rotation.y = Math.sin(t * 0.45) * 0.25;
    const scale = 1 + Math.sin(t * 2.2) * 0.04;
    starRef.current.scale.setScalar(scale);
  });

  return (
    <group name="christmas-tree" position={[0, 0, 0]}>
      {/* Snow-covered winter floor mound */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <cylinderGeometry args={[3.6, 4.2, 0.2, 48]} />
        <meshStandardMaterial color="#dde8f2" roughness={0.85} metalness={0.05} />
      </mesh>

      {/* Luxury crimson & gold velvet tree skirt */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[1.55, 1.82, 0.08, 40]} />
        <meshStandardMaterial color="#7a1220" roughness={0.78} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.5, 1.62, 48]} />
        <meshStandardMaterial
          color="#d4af37"
          roughness={0.32}
          metalness={0.82}
          emissive="#8c6812"
          emissiveIntensity={0.25}
        />
      </mesh>

      {/* Natural cedar trunk */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.34, 0.92, 16]} />
        <meshStandardMaterial color="#4a2e1d" roughness={0.92} metalness={0.04} />
      </mesh>

      {/* Multi-tier lush evergreen pine boughs with subtle frosted snow rims */}
      {FOLIAGE_TIERS.map((tier, index) => (
        <group key={tier.y} position={[0, tier.y, 0]} rotation={[0, index * 0.52, 0]}>
          <mesh castShadow receiveShadow>
            <coneGeometry args={[tier.radius, tier.height, 24]} />
            <meshStandardMaterial color={tier.color} roughness={0.82} metalness={0.06} />
          </mesh>
          {/* Delicate winter frost rim */}
          <mesh position={[0, -tier.height * 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[tier.radius * 0.94, 0.032, 8, 32]} />
            <meshStandardMaterial
              color="#d9eaf5"
              roughness={0.72}
              metalness={0.08}
              opacity={0.75}
              transparent
            />
          </mesh>
        </group>
      ))}

      {/* Sculpted Golden Star Topper */}
      <group ref={starRef} position={[0, 5.28, 0]}>
        <mesh geometry={starGeometry} position={[0, 0, -0.04]} castShadow>
          <meshStandardMaterial
            color="#f5d77f"
            roughness={0.18}
            metalness={0.9}
            emissive="#f5c542"
            emissiveIntensity={0.85}
          />
        </mesh>
        <pointLight color="#ffdfa0" intensity={3.2} distance={7.5} decay={2} />
      </group>
    </group>
  );
}
