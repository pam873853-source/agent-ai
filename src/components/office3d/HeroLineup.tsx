"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { AGENTS_PUBLIC } from "@/config/agent-public";
import { VoxelCharacter, type Pose } from "./VoxelCharacter";
import { Box, FitFov } from "./primitives";

function Rig({ reduced }: { reduced: boolean }) {
  const { camera, pointer } = useThree();
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 2.5);
    const tx = reduced ? 0 : pointer.x * 1.2;
    const ty = reduced ? 0 : pointer.y * 0.5;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (2.3 + ty - camera.position.y) * k;
    camera.lookAt(0, 0.55, 1.2);
  });
  return null;
}

function Lineup({ reduced, statuses }: { reduced: boolean; statuses: Record<string, string> }) {
  const [waver, setWaver] = useState(1);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setWaver((w) => (w + 1 + Math.floor(Math.random() * 4)) % 6), 3200);
    return () => clearInterval(id);
  }, [reduced]);
  useFrame((s) => {
    if (group.current && !reduced) group.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.25) * 0.08;
  });
  return (
    <group ref={group}>
      {AGENTS_PUBLIC.map((a, i) => {
        const angle = (i - 2.5) * 0.3;
        const x = Math.sin(angle) * 5.2;
        const z = -Math.cos(angle) * 5.2 + 5.2;
        const st = statuses[a.id] ?? "IDLE";
        const pose: Pose = st === "WORKING" ? "typing" : st === "THINKING" ? "thinking" : st === "ERROR" ? "error" : i === waver ? "wave" : "idle";
        return (
          <group key={a.id} position={[x, 0.14, z]} rotation={[0, Math.PI - angle * 0.9, 0]}>
            <Box size={[0.9, 0.14, 0.9]} position={[0, -0.07, 0]} color="#1b1b1b" rough={0.6} />
            <Box size={[0.92, 0.012, 0.92]} position={[0, 0.002, 0]} color="#2c2c2c" emissive="#ffffff" ei={st === "IDLE" ? 0.04 : 0.25} shadow={false} />
            <VoxelCharacter look={a.look} pose={pose} seated={false} hood={a.id === "raka"} reduced={reduced} seed={i} />
            <Html position={[0, -0.32, 0]} center distanceFactor={9} style={{ pointerEvents: "none" }}>
              <div className="whitespace-nowrap rounded-full border border-white/10 bg-black/70 px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-neutral-300">{a.name}</div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

export default function HeroLineup({ reduced, mobile, paused, statuses }: { reduced: boolean; mobile: boolean; paused: boolean; statuses: Record<string, string> }) {
  return (
    <Canvas
      shadows={!mobile}
      dpr={mobile ? [1, 1.25] : [1, 1.75]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 2.1, 7.6], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      aria-label="Enam karakter pekerja AI dalam 3D"
    >
      <FitFov baseFov={38} refAspect={2.1} maxFov={70} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#ffffff", "#111111", 0.5]} />
      <directionalLight position={[4, 8, 6]} intensity={2.2} castShadow={!mobile} shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} />
      <spotLight position={[0, 6, 2]} angle={0.7} penumbra={0.9} intensity={30} distance={14} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 1]}>
        <circleGeometry args={[8, 48]} />
        <shadowMaterial opacity={0.45} />
      </mesh>
      <Lineup reduced={reduced} statuses={statuses} />
      <Rig reduced={reduced} />
    </Canvas>
  );
}
