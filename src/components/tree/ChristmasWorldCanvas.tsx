"use client";

import { Suspense, useCallback, type ReactNode } from "react";
import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { ChristmasTree } from "@/components/tree/ChristmasTree";
import { FallingSnow } from "@/components/tree/FallingSnow";
import { TreeLights } from "@/components/tree/TreeLights";

export interface ChristmasWorldCanvasProps {
  readonly reducedMotion?: boolean;
  readonly isCompact?: boolean;
  readonly onContextLost?: () => void;
  readonly children?: ReactNode;
}

export function ChristmasWorldCanvas({
  reducedMotion = false,
  isCompact = false,
  onContextLost,
  children,
}: ChristmasWorldCanvasProps) {
  const handleCreated = useCallback(
    ({ gl }: { gl: { domElement: HTMLCanvasElement } }) => {
      const domElement = gl.domElement;
      const listener = (event: Event) => {
        event.preventDefault();
        onContextLost?.();
      };
      domElement.addEventListener("webglcontextlost", listener, false);
    },
    [onContextLost]
  );

  return (
    <Canvas
      shadows
      dpr={isCompact ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 2.95, 7.6], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: !isCompact, powerPreference: "high-performance", alpha: true }}
      onCreated={handleCreated}
      className="h-full w-full"
    >
      <color attach="background" args={["#061412"]} />
      <fog attach="fog" args={["#061412", 10, 24]} />

      {/* Warm luxury holiday cinematic lighting rig */}
      <ambientLight intensity={0.42} color="#dce8ff" />
      <hemisphereLight args={["#b8d4ff", "#1c140d", 0.55]} />
      <directionalLight
        position={[5.5, 8.5, 6.2]}
        intensity={1.35}
        color="#ffe8c2"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-5, 4.5, -4]} intensity={0.65} color="#8ab4f8" />
      <pointLight
        position={[0, 2.2, 3.8]}
        intensity={1.1}
        color="#ffcf7a"
        distance={10}
        decay={2}
      />

      <Suspense fallback={null}>
        <group position={[0, -0.35, 0]}>
          <ChristmasTree reducedMotion={reducedMotion} />
          <TreeLights count={isCompact ? 64 : 104} reducedMotion={reducedMotion} />
          {children}
        </group>
        <FallingSnow count={isCompact ? 110 : 240} reducedMotion={reducedMotion} />
      </Suspense>

      <OrbitControls
        makeDefault
        target={[0, 2.25, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        autoRotate={!reducedMotion}
        autoRotateSpeed={0.38}
        minDistance={4.8}
        maxDistance={11.5}
        minPolarAngle={Math.PI * 0.24}
        maxPolarAngle={Math.PI * 0.54}
      />
    </Canvas>
  );
}
