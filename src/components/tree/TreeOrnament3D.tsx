"use client";

import { useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { OrnamentShape } from "@/lib/ornaments/catalog";
import type { TreeSlotPosition3D } from "@/lib/tree/slot-layout";
import type { PublicTreeOrnamentDto } from "@/services/ornaments/tree-ornaments-service";

export interface TreeOrnament3DProps {
  readonly ornament: PublicTreeOrnamentDto;
  readonly slot: TreeSlotPosition3D;
  readonly isHighlighted?: boolean;
  readonly isOpenable?: boolean;
  readonly isOpening?: boolean;
  readonly reducedMotion?: boolean;
  readonly onSelect?: (ornament: PublicTreeOrnamentDto) => void;
}

const SHARED_ORNAMENT_GEOMETRY_CACHE = new Map<OrnamentShape, THREE.BufferGeometry>();

export function buildOrnamentGeometry(shape: OrnamentShape): THREE.BufferGeometry {
  switch (shape) {
    case "teardrop": {
      const points = [
        new THREE.Vector2(0.001, -0.22),
        new THREE.Vector2(0.08, -0.17),
        new THREE.Vector2(0.14, -0.07),
        new THREE.Vector2(0.135, 0.04),
        new THREE.Vector2(0.09, 0.14),
        new THREE.Vector2(0.03, 0.2),
        new THREE.Vector2(0.001, 0.21),
      ];
      return new THREE.LatheGeometry(points, 24);
    }
    case "finial": {
      const points = [
        new THREE.Vector2(0.001, -0.26),
        new THREE.Vector2(0.045, -0.18),
        new THREE.Vector2(0.145, -0.05),
        new THREE.Vector2(0.11, 0.06),
        new THREE.Vector2(0.13, 0.14),
        new THREE.Vector2(0.04, 0.21),
        new THREE.Vector2(0.001, 0.22),
      ];
      return new THREE.LatheGeometry(points, 24);
    }
    case "medallion":
      return new THREE.CylinderGeometry(0.16, 0.16, 0.055, 8);
    case "filigree-orb":
      return new THREE.IcosahedronGeometry(0.165, 2);
    case "sphere":
    default:
      return new THREE.SphereGeometry(0.165, 28, 28);
  }
}

export function getSharedOrnamentGeometry(shape: OrnamentShape): THREE.BufferGeometry {
  const cached = SHARED_ORNAMENT_GEOMETRY_CACHE.get(shape);
  if (cached) {
    return cached;
  }
  const built = buildOrnamentGeometry(shape);
  SHARED_ORNAMENT_GEOMETRY_CACHE.set(shape, built);
  return built;
}

export function TreeOrnament3D({
  ornament,
  slot,
  isHighlighted = false,
  isOpenable = false,
  isOpening = false,
  reducedMotion = false,
  onSelect,
}: TreeOrnament3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const config = ornament.ornamentDesign.materialConfig;
  const bodyGeometry = useMemo(() => getSharedOrnamentGeometry(config.shape), [config.shape]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) {
      return;
    }

    const t = clock.getElapsedTime();
    if (!reducedMotion) {
      const sway = Math.sin(t * 1.35 + slot.slotIndex * 0.9) * 0.055;
      group.rotation.z = sway;
      group.rotation.y =
        slot.angle + (isOpening ? t * 2.4 : Math.sin(t * 0.7 + slot.slotIndex) * 0.14);
    }

    const baseScale = hovered ? 1.16 : isHighlighted ? 1.12 : 1.0;
    const pulse =
      isHighlighted && !reducedMotion
        ? 1 + Math.sin(t * 3.1) * 0.06
        : isOpening && !reducedMotion
          ? 1.24
          : 1;
    group.scale.setScalar(baseScale * pulse);

    if (haloRef.current && !reducedMotion) {
      haloRef.current.rotation.z = t * 0.9;
    }
  });

  function handleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    onSelect?.(ornament);
  }

  function handlePointerOver(event: ThreeEvent<PointerEvent>) {
    event.stopPropagation();
    setHovered(true);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  }

  function handlePointerOut() {
    setHovered(false);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  }

  return (
    <group
      ref={groupRef}
      position={[slot.x, slot.y, slot.z]}
      name={`ornament-${ornament.id}`}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Brushed Gold Hanging Hook & Crown Cap */}
      <mesh position={[0, 0.23, 0]}>
        <torusGeometry args={[0.036, 0.01, 8, 18]} />
        <meshStandardMaterial color="#e5c158" roughness={0.22} metalness={0.92} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.044, 0.056, 0.065, 16]} />
        <meshStandardMaterial color="#d4af37" roughness={0.24} metalness={0.88} />
      </mesh>

      {/* Main PBR Luxury Ornament Body */}
      <mesh
        geometry={bodyGeometry}
        rotation={config.shape === "medallion" ? [Math.PI / 2, 0, 0] : [0, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={config.color}
          roughness={config.roughness}
          metalness={config.metalness}
          clearcoat={config.clearcoat}
          clearcoatRoughness={0.12}
          transmission={config.transmission}
          thickness={0.35}
          emissive={isHighlighted || isOpening ? "#f3cf68" : config.accent}
          emissiveIntensity={
            isOpening
              ? 0.95
              : isHighlighted
                ? 0.48
                : hovered
                  ? config.emissiveIntensity + 0.18
                  : config.emissiveIntensity
          }
        />
      </mesh>

      {/* Decorative Metallic Accent Band */}
      {(config.shape === "sphere" || config.shape === "filigree-orb") && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.168, 0.011, 8, 28]} />
          <meshStandardMaterial
            color={config.accent}
            roughness={0.2}
            metalness={0.9}
            emissive={config.accent}
            emissiveIntensity={0.25}
          />
        </mesh>
      )}

      {/* Golden Personal Reveal Aura Ring & Glow */}
      {(isHighlighted || isOpening) && (
        <>
          <mesh ref={haloRef} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.25, 0.016, 12, 36]} />
            <meshStandardMaterial
              color="#ffe58f"
              emissive="#ffcf54"
              emissiveIntensity={isOpening ? 2.4 : 1.45}
              toneMapped={false}
            />
          </mesh>
          <pointLight color="#ffe08a" intensity={isOpening ? 4.2 : 1.8} distance={2.6} decay={2} />
        </>
      )}

      {/* Recipient Nameplate — displays ONLY the recipient's name (never Secret Santa!) */}
      <Html position={[0, -0.28, 0]} center distanceFactor={7.5} style={{ pointerEvents: "none" }}>
        <div
          className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-lg backdrop-blur-md transition ${
            isHighlighted
              ? "border-warm-gold bg-christmas-crimson/95 text-gold-shimmer"
              : hovered
                ? "border-warm-gold/80 bg-midnight-pine/95 text-champagne-ivory"
                : "border-warm-gold/45 bg-midnight-pine/80 text-champagne-ivory/95"
          }`}
        >
          <span>{ornament.recipientName}</span>
          {isHighlighted && isOpenable && (
            <span className="ml-1.5 text-[10px] tracking-wider text-gold-shimmer uppercase">
              ✦ Open
            </span>
          )}
        </div>
      </Html>
    </group>
  );
}
