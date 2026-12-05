"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Box, damp } from "./primitives";
import type { AgentPublic } from "@/config/agent-public";

export type Pose = "idle" | "typing" | "thinking" | "talking" | "success" | "error" | "walking" | "wave";

type Props = {
  look: AgentPublic["look"];
  pose: Pose;
  seated: boolean;
  hood?: boolean;
  reduced?: boolean;
  seed?: number;
};

/**
 * Karakter voxel/pixel-art yang dibangun dari kubus Three.js.
 * Semua pose dianimasikan secara prosedural (tanpa file model eksternal).
 */
export function VoxelCharacter({ look, pose, seated, hood, reduced, seed = 0 }: Props) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime + seed * 1.7;
    const k = reduced ? 0.25 : 1; // amplitudo animasi
    const sitting = seated && pose !== "walking";
    // target sudut [armL.x, armL.z, foreL.x, armR.x, armR.z, foreR.x, headX, headY, headZ, bodyY]
    let aLx = 0.12, aLz = 0.06, fL = 0.1, aRx = 0.12, aRz = -0.06, fR = 0.1, hX = 0, hY = 0, hZ = 0;
    let bob = Math.sin(t * 1.6) * 0.008 * k;
    let lLx = sitting ? Math.PI / 2 : 0, lRx = lLx, kL = sitting ? -Math.PI / 2 : 0, kR = kL;
    let mouthS = 1;

    switch (pose) {
      case "typing":
        aLx = aRx = 0.95; fL = fR = 0.75; aLz = 0.12; aRz = -0.12;
        fL += Math.sin(t * 16) * 0.12 * k; fR += Math.sin(t * 16 + 1.4) * 0.12 * k;
        hX = 0.12 + Math.sin(t * 2) * 0.03 * k; hY = Math.sin(t * 0.7) * 0.08 * k;
        break;
      case "thinking":
        aRx = 2.0; aRz = -0.25; fR = 1.9; aLx = sitting ? 0.6 : 0.2; fL = 0.6;
        hZ = 0.14 + Math.sin(t * 1.1) * 0.04 * k; hX = -0.12; hY = Math.sin(t * 0.6) * 0.25 * k;
        break;
      case "talking":
        aRx = 0.9 + Math.sin(t * 3.2) * 0.35 * k; aRz = -0.3; fR = 0.9 + Math.sin(t * 4) * 0.2 * k;
        aLx = 0.6 + Math.sin(t * 2.6 + 1) * 0.25 * k; fL = 0.7;
        hX = Math.sin(t * 5) * 0.05 * k; hY = Math.sin(t * 1.3) * 0.12 * k;
        mouthS = 1 + Math.abs(Math.sin(t * 11)) * 2.4 * k;
        break;
      case "success":
        aLx = aRx = 2.9 + Math.sin(t * 8) * 0.12 * k; aLz = 0.35; aRz = -0.35; fL = fR = 0.2;
        bob = Math.abs(Math.sin(t * 6)) * 0.08 * k; hX = -0.15; mouthS = 2;
        break;
      case "error":
        aLx = aRx = 2.5; aLz = 0.75; aRz = -0.75; fL = fR = 1.7;
        hY = Math.sin(t * 7) * 0.22 * k; hX = 0.1;
        break;
      case "wave":
        aRx = 0.2; aRz = -2.6 + Math.sin(t * 7) * 0.3 * k; fR = 0.3;
        hZ = Math.sin(t * 2) * 0.06 * k; mouthS = 1.8;
        break;
      case "walking": {
        const s = Math.sin(t * 8.5);
        lLx = s * 0.55 * k; lRx = -s * 0.55 * k; kL = Math.max(0, -s) * -0.5 * k; kR = Math.max(0, s) * -0.5 * k;
        aLx = -s * 0.5 * k; aRx = s * 0.5 * k; fL = fR = 0.25;
        bob = Math.abs(Math.cos(t * 8.5)) * 0.04 * k;
        break;
      }
      default:
        if (sitting) { aLx = aRx = 0.55; fL = fR = 0.65; aLz = 0.1; aRz = -0.1; }
        hY = Math.sin(t * 0.45) * 0.35 * k; hX = Math.sin(t * 0.8) * 0.04 * k;
    }

    const L = 9;
    const set = (g: THREE.Group | null, x: number, z?: number) => {
      if (!g) return;
      g.rotation.x = damp(g.rotation.x, x, L, dt);
      if (z !== undefined) g.rotation.z = damp(g.rotation.z, z, L, dt);
    };
    // nilai z positif = lengan keluar; lengan kiri berada di -x sehingga tandanya dibalik
    set(armL.current, aLx, -aLz); set(armR.current, aRx, -aRz); set(foreL.current, fL); set(foreR.current, fR);
    set(legL.current, lLx); set(legR.current, lRx); set(kneeL.current, kL); set(kneeR.current, kR);
    if (head.current) {
      head.current.rotation.x = damp(head.current.rotation.x, hX, 6, dt);
      head.current.rotation.y = damp(head.current.rotation.y, hY, 6, dt);
      head.current.rotation.z = damp(head.current.rotation.z, hZ, 6, dt);
    }
    if (body.current) {
      const hip = sitting ? 0.52 : 0.78;
      body.current.position.y = damp(body.current.position.y, hip + bob, 10, dt);
      const breathe = 1 + Math.sin(t * 1.8) * 0.012 * k;
      body.current.scale.set(1, breathe, 1);
    }
    if (mouth.current) mouth.current.scale.y = damp(mouth.current.scale.y, 0.03 * mouthS, 18, dt);
  });

  const { shirt, pants, hair, skin, accessory } = look;
  const shoe = "#0c0c0c";
  return (
    <group ref={body} position={[0, seated ? 0.52 : 0.78, 0]}>
      {/* Kaki */}
      {([[-0.12, legL, kneeL], [0.12, legR, kneeR]] as const).map(([x, leg, knee], i) => (
        <group key={i} ref={leg} position={[x, 0, 0]}>
          <Box size={[0.19, 0.4, 0.21]} position={[0, -0.2, 0]} color={pants} />
          <group ref={knee} position={[0, -0.4, 0]}>
            <Box size={[0.18, 0.34, 0.2]} position={[0, -0.17, 0]} color={pants} />
            <Box size={[0.2, 0.08, 0.3]} position={[0, -0.36, -0.05]} color={shoe} />
          </group>
        </group>
      ))}
      {/* Badan */}
      <Box size={[0.52, 0.62, 0.3]} position={[0, 0.31, 0]} color={shirt} />
      <Box size={[0.54, 0.06, 0.32]} position={[0, 0.02, 0]} color={pants} />
      {hood && (
        <>
          <Box size={[0.44, 0.24, 0.12]} position={[0, 0.6, 0.18]} color={shirt} />
          <Box size={[0.03, 0.2, 0.02]} position={[-0.07, 0.48, -0.16]} color="#d8d8d8" shadow={false} />
          <Box size={[0.03, 0.2, 0.02]} position={[0.07, 0.48, -0.16]} color="#d8d8d8" shadow={false} />
          <Box size={[0.34, 0.14, 0.02]} position={[0, 0.14, -0.155]} color="#2a2a2a" shadow={false} />
        </>
      )}
      {accessory === "tie" && (
        <>
          <Box size={[0.2, 0.06, 0.02]} position={[0, 0.58, -0.155]} color="#fafafa" shadow={false} />
          <Box size={[0.07, 0.4, 0.02]} position={[0, 0.36, -0.16]} color="#141414" shadow={false} />
        </>
      )}
      {accessory === "badge" && (
        <>
          <Box size={[0.11, 0.14, 0.02]} position={[0.13, 0.4, -0.16]} color="#ffffff" emissive="#ffffff" ei={0.25} shadow={false} />
          <Box size={[0.36, 0.05, 0.02]} position={[0, 0.58, -0.155]} color="#1d1d1d" shadow={false} />
        </>
      )}
      {accessory === "cap" && (
        <Box size={[0.28, 0.2, 0.02]} position={[-0.08, 0.32, -0.16]} color="#f5f5f5" emissive="#ffffff" ei={0.1} shadow={false} />
      )}
      {/* Lengan */}
      {([[-0.33, armL, foreL], [0.33, armR, foreR]] as const).map(([x, arm, fore], i) => (
        <group key={i} ref={arm} position={[x, 0.56, 0]}>
          <Box size={[0.15, 0.3, 0.17]} position={[0, -0.13, 0]} color={shirt} />
          <group ref={fore} position={[0, -0.28, 0]}>
            <Box size={[0.14, 0.24, 0.16]} position={[0, -0.12, 0]} color={shirt} />
            <Box size={[0.13, 0.11, 0.14]} position={[0, -0.29, 0]} color={skin} />
          </group>
        </group>
      ))}
      {/* Kepala */}
      <group ref={head} position={[0, 0.64, 0]}>
        <Box size={[0.16, 0.08, 0.16]} position={[0, 0.02, 0]} color={skin} />
        <Box size={[0.44, 0.42, 0.42]} position={[0, 0.27, 0]} color={skin} />
        <Box size={[0.46, 0.12, 0.45]} position={[0, 0.5, 0.01]} color={hair} />
        <Box size={[0.46, 0.32, 0.1]} position={[0, 0.36, 0.19]} color={hair} />
        <Box size={[0.06, 0.2, 0.36]} position={[-0.22, 0.38, 0.04]} color={hair} />
        <Box size={[0.06, 0.2, 0.36]} position={[0.22, 0.38, 0.04]} color={hair} />
        <Box size={[0.44, 0.07, 0.06]} position={[0, 0.44, -0.2]} color={hair} />
        {/* mata */}
        <Box size={[0.07, 0.07, 0.02]} position={[-0.1, 0.3, -0.215]} color="#0a0a0a" shadow={false} />
        <Box size={[0.07, 0.07, 0.02]} position={[0.1, 0.3, -0.215]} color="#0a0a0a" shadow={false} />
        <Box size={[0.025, 0.025, 0.01]} position={[-0.085, 0.315, -0.228]} color="#ffffff" shadow={false} />
        <Box size={[0.025, 0.025, 0.01]} position={[0.115, 0.315, -0.228]} color="#ffffff" shadow={false} />
        <mesh ref={mouth} position={[0, 0.16, -0.215]} scale={[0.12, 0.03, 0.02]} castShadow={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#3a2420" roughness={0.9} />
        </mesh>
        {accessory === "glasses" && (
          <>
            <Box size={[0.15, 0.12, 0.012]} position={[-0.1, 0.3, -0.232]} color="#cfd6da" opacity={0.22} rough={0.1} shadow={false} />
            <Box size={[0.15, 0.12, 0.012]} position={[0.1, 0.3, -0.232]} color="#cfd6da" opacity={0.22} rough={0.1} shadow={false} />
            <Box size={[0.42, 0.03, 0.02]} position={[0, 0.37, -0.238]} color="#050505" shadow={false} />
            <Box size={[0.15, 0.025, 0.02]} position={[-0.1, 0.235, -0.238]} color="#050505" shadow={false} />
            <Box size={[0.15, 0.025, 0.02]} position={[0.1, 0.235, -0.238]} color="#050505" shadow={false} />
            {[-0.185, -0.015, 0.015, 0.185].map((x) => (
              <Box key={x} size={[0.025, 0.14, 0.02]} position={[x, 0.302, -0.238]} color="#050505" shadow={false} />
            ))}
            <Box size={[0.02, 0.03, 0.4]} position={[-0.228, 0.34, -0.03]} color="#050505" shadow={false} />
            <Box size={[0.02, 0.03, 0.4]} position={[0.228, 0.34, -0.03]} color="#050505" shadow={false} />
          </>
        )}
        {accessory === "headset" && (
          <>
            <Box size={[0.52, 0.06, 0.1]} position={[0, 0.585, 0]} color="#f0f0f0" rough={0.4} />
            <Box size={[0.06, 0.3, 0.08]} position={[-0.255, 0.43, 0]} color="#f0f0f0" rough={0.4} />
            <Box size={[0.06, 0.3, 0.08]} position={[0.255, 0.43, 0]} color="#f0f0f0" rough={0.4} />
            <Box size={[0.09, 0.18, 0.18]} position={[-0.265, 0.28, 0]} color="#111" />
            <Box size={[0.09, 0.18, 0.18]} position={[0.265, 0.28, 0]} color="#111" />
            <Box size={[0.03, 0.03, 0.24]} position={[-0.25, 0.2, -0.12]} rotation={[0, 0.45, 0]} color="#111" shadow={false} />
            <Box size={[0.06, 0.05, 0.05]} position={[-0.18, 0.18, -0.235]} color="#ffffff" emissive="#ffffff" ei={0.5} shadow={false} />
          </>
        )}
        {accessory === "cap" && (
          <>
            <Box size={[0.48, 0.12, 0.47]} position={[0, 0.55, 0.01]} color="#e0e0e0" />
            <Box size={[0.42, 0.03, 0.2]} position={[0, 0.5, -0.3]} color="#e0e0e0" />
          </>
        )}
      </group>
    </group>
  );
}
