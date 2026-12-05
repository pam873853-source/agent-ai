"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Box, BOX, mat } from "./primitives";
import type { AgentPublic } from "@/config/agent-public";

export type Activity = "active" | "thinking" | "idle" | "error";
type ScreenKind = "code" | "logs" | "design" | "terminal" | "chat" | "tests";

const LINE_ON = () => mat("#ffffff", { emissive: "#ffffff", ei: 0.9, rough: 1 });
const LINE_DIM = () => mat("#9a9a9a", { emissive: "#bdbdbd", ei: 0.25, rough: 1 });
const LINE_ERR = () => mat("#fca5a5", { emissive: "#f87171", ei: 0.9, rough: 1 });

/** Layar monitor dengan konten prosedural yang beranimasi sesuai status nyata agent. */
function Screen({ w, h, kind, activity, position, rotation, reduced, stand = true }: { w: number; h: number; kind: ScreenKind; activity: Activity; position: [number, number, number]; rotation?: [number, number, number]; reduced?: boolean; stand?: boolean }) {
  const content = useRef<THREE.Group>(null);
  const screenMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0d0d", emissive: new THREE.Color("#1c1c1c"), emissiveIntensity: 1, roughness: 0.4 }), []);
  const rows = useMemo(() => {
    const rnd = (i: number) => (Math.sin(i * 91.7 + w * 13) + 1) / 2;
    return Array.from({ length: 9 }, (_, i) => ({ indent: Math.floor(rnd(i) * 3) * 0.05, len: 0.25 + rnd(i + 7) * 0.55 }));
  }, [w]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const target = activity === "active" ? "#2b2b2b" : activity === "error" ? "#3a1414" : activity === "thinking" ? "#222" : "#141414";
    screenMat.emissive.lerp(new THREE.Color(target), 0.08);
    const g = content.current;
    if (!g) return;
    const on = activity === "active" || activity === "error";
    const m = activity === "error" ? LINE_ERR() : on ? LINE_ON() : LINE_DIM();
    g.children.forEach((c, i) => {
      const mesh = c as THREE.Mesh;
      mesh.material = m;
      if (kind === "code" || kind === "logs" || kind === "terminal") {
        // baris kode menggulir ke atas saat agent benar-benar bekerja
        const speed = on && !reduced ? 0.11 : 0;
        const y = ((i * (h / 9) + t * speed) % (h * 0.92)) - h * 0.42;
        mesh.position.y = -y;
      } else if (kind === "chat") {
        mesh.visible = on ? ((t * 0.8 + i) % 5) > 0.6 : i < 3;
      } else if (kind === "tests") {
        mesh.visible = on ? i <= Math.floor((t * 1.4) % 7) : true;
      } else if (kind === "design" && i === 0 && on && !reduced) {
        mesh.rotation.y = t * 1.2;
        mesh.rotation.x = t * 0.7;
      }
    });
    if (activity === "thinking") g.children.forEach((c, i) => ((c as THREE.Mesh).visible = Math.floor(t * 3) % 3 === i % 3 || i > 2));
  });

  const items: React.ReactNode[] = [];
  if (kind === "code" || kind === "logs" || kind === "terminal") {
    rows.forEach((r, i) => {
      const lw = (w * 0.86) * r.len;
      items.push(<mesh key={i} geometry={BOX} scale={[lw, 0.022, 0.004]} position={[-w * 0.43 + r.indent + lw / 2, 0, 0]} />);
    });
  } else if (kind === "chat") {
    for (let i = 0; i < 5; i++) {
      const left = i % 2 === 0;
      const bw = w * (0.35 + ((i * 37) % 5) * 0.06);
      items.push(<mesh key={i} geometry={BOX} scale={[bw, 0.055, 0.004]} position={[left ? -w / 2 + 0.05 + bw / 2 : w / 2 - 0.05 - bw / 2, h * 0.36 - i * (h / 5.6), 0]} />);
    }
  } else if (kind === "tests") {
    for (let i = 0; i < 7; i++) {
      items.push(<mesh key={i} geometry={BOX} scale={[w * 0.62, 0.025, 0.004]} position={[w * 0.06, h * 0.38 - i * (h / 8), 0]} />);
    }
  } else {
    items.push(<mesh key="cube" geometry={BOX} scale={[0.14, 0.14, 0.14]} position={[-w * 0.15, 0, 0.06]} />);
    items.push(<mesh key="a" geometry={BOX} scale={[w * 0.3, h * 0.2, 0.004]} position={[w * 0.25, h * 0.22, 0]} />);
    items.push(<mesh key="b" geometry={BOX} scale={[w * 0.3, h * 0.12, 0.004]} position={[w * 0.25, -h * 0.05, 0]} />);
    items.push(<mesh key="c" geometry={BOX} scale={[w * 0.86, 0.02, 0.004]} position={[0, -h * 0.36, 0]} />);
  }

  return (
    <group position={position} rotation={rotation}>
      <Box size={[w + 0.06, h + 0.06, 0.04]} color="#0a0a0a" rough={0.5} />
      <mesh position={[0, 0, 0.022]} material={screenMat}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <group ref={content} position={[0, 0, 0.028]}>{items}</group>
      {stand && (
        <>
          <Box size={[0.05, 0.22, 0.05]} position={[0, -h / 2 - 0.1, -0.04]} color="#1a1a1a" />
          <Box size={[0.26, 0.02, 0.18]} position={[0, -h / 2 - 0.21, -0.02]} color="#1a1a1a" />
        </>
      )}
    </group>
  );
}

function Leds({ position, active }: { position: [number, number, number]; active: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((s) => {
    g.current?.children.forEach((c, i) => {
      (c as THREE.Mesh).visible = active ? Math.sin(s.clock.elapsedTime * (6 + i * 1.3) + i) > -0.2 : i % 3 === 0;
    });
  });
  return (
    <group ref={g} position={position}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} geometry={BOX} scale={[0.03, 0.03, 0.01]} position={[(i % 3) * 0.06 - 0.06, -Math.floor(i / 3) * 0.24, 0]} material={mat("#fff", { emissive: "#ffffff", ei: 1.2 })} />
      ))}
    </group>
  );
}

/** Meja kerja lengkap (meja, kursi, monitor, properti sesuai peran). Ruang lokal: karakter menghadap -Z. */
export function Workstation({ desk, activity, reduced }: { desk: AgentPublic["look"]["desk"]; activity: Activity; reduced?: boolean }) {
  const wood = "#1e1e1e";
  const top = "#2a2a2a";
  const deskZ = -0.88;
  const topY = 0.74;
  return (
    <group>
      {/* meja */}
      <Box size={[1.7, 0.06, 0.78]} position={[0, topY, deskZ]} color={top} rough={0.6} />
      {[-0.8, 0.8].map((x) => (
        <Box key={x} size={[0.06, topY, 0.7]} position={[x, topY / 2, deskZ]} color={wood} />
      ))}
      <Box size={[1.56, 0.3, 0.03]} position={[0, topY - 0.2, deskZ - 0.36]} color={wood} />
      {/* kursi */}
      <group>
        <Box size={[0.58, 0.08, 0.56]} position={[0, 0.46, 0.02]} color="#1a1a1a" rough={0.7} />
        <Box size={[0.56, 0.62, 0.08]} position={[0, 0.82, 0.3]} color="#1a1a1a" rough={0.7} />
        <Box size={[0.06, 0.36, 0.06]} position={[0, 0.25, 0.02]} color="#333" metal={0.6} rough={0.4} />
        <Box size={[0.6, 0.04, 0.06]} position={[0, 0.06, 0.02]} color="#2a2a2a" />
        <Box size={[0.06, 0.04, 0.6]} position={[0, 0.06, 0.02]} color="#2a2a2a" />
      </group>
      {/* keyboard + mouse + mug */}
      <Box size={[0.5, 0.025, 0.16]} position={[0, topY + 0.04, deskZ + 0.24]} color="#141414" />
      <Box size={[0.07, 0.03, 0.1]} position={[0.38, topY + 0.045, deskZ + 0.24]} color="#141414" />
      <Box size={[0.08, 0.1, 0.08]} position={[-0.65, topY + 0.08, deskZ + 0.15]} color="#e8e8e8" />

      {desk === "laptop" && (
        <>
          <Screen w={0.78} h={0.44} kind="code" activity={activity} position={[0.15, 1.17, deskZ - 0.2]} reduced={reduced} />
          <Box size={[0.42, 0.02, 0.3]} position={[-0.48, topY + 0.04, deskZ + 0.05]} color="#3a3a3a" metal={0.5} rough={0.4} />
          <group position={[-0.48, topY + 0.05, deskZ - 0.1]} rotation={[-0.25, 0, 0]}>
            <Box size={[0.42, 0.28, 0.015]} position={[0, 0.14, 0]} color="#3a3a3a" metal={0.5} rough={0.4} />
            <Screen w={0.38} h={0.24} kind="code" activity={activity} position={[0, 0.14, 0.0]} reduced={reduced} stand={false} />
          </group>
        </>
      )}
      {desk === "dual" && (
        <>
          <Screen w={0.66} h={0.42} kind="code" activity={activity} position={[-0.36, 1.16, deskZ - 0.15]} rotation={[0, 0.22, 0]} reduced={reduced} />
          <Screen w={0.66} h={0.42} kind="logs" activity={activity} position={[0.36, 1.16, deskZ - 0.15]} rotation={[0, -0.22, 0]} reduced={reduced} />
        </>
      )}
      {desk === "tablet" && (
        <>
          <Screen w={0.92} h={0.5} kind="design" activity={activity} position={[0, 1.2, deskZ - 0.18]} reduced={reduced} />
          <Box size={[0.34, 0.02, 0.24]} position={[0.5, topY + 0.04, deskZ + 0.12]} color="#101010" />
          <Box size={[0.28, 0.005, 0.18]} position={[0.5, topY + 0.055, deskZ + 0.12]} color="#2b2b2b" emissive="#ffffff" ei={activity === "active" ? 0.15 : 0.02} />
          <Box size={[0.015, 0.015, 0.18]} position={[0.62, topY + 0.07, deskZ + 0.1]} rotation={[0, 0.5, 0]} color="#d0d0d0" />
        </>
      )}
      {desk === "servers" && (
        <>
          <Screen w={0.78} h={0.44} kind="terminal" activity={activity} position={[0, 1.17, deskZ - 0.18]} reduced={reduced} />
          <group position={[1.15, 0, deskZ]}>
            <Box size={[0.42, 1.5, 0.5]} position={[0, 0.75, 0]} color="#121212" rough={0.5} metal={0.3} />
            {[0.3, 0.6, 0.9, 1.2].map((y) => (
              <Box key={y} size={[0.38, 0.2, 0.01]} position={[0, y, 0.255]} color="#1d1d1d" />
            ))}
            <Leds position={[0, 1.27, 0.262]} active={activity === "active"} />
            <Leds position={[0, 0.67, 0.262]} active={activity === "active"} />
          </group>
        </>
      )}
      {desk === "console" && (
        <>
          <Screen w={0.86} h={0.48} kind="chat" activity={activity} position={[0, 1.19, deskZ - 0.18]} reduced={reduced} />
          <Box size={[0.05, 0.2, 0.05]} position={[0.55, topY + 0.13, deskZ + 0.05]} color="#1a1a1a" />
          <Box size={[0.08, 0.08, 0.08]} position={[0.55, topY + 0.26, deskZ + 0.05]} color="#2a2a2a" emissive="#ffffff" ei={activity === "active" ? 0.3 : 0} />
        </>
      )}
      {desk === "checklist" && (
        <>
          <Screen w={0.8} h={0.46} kind="tests" activity={activity} position={[0, 1.18, deskZ - 0.18]} reduced={reduced} />
          <group position={[0.55, topY + 0.04, deskZ + 0.12]} rotation={[0, -0.3, 0]}>
            <Box size={[0.24, 0.015, 0.32]} color="#3b3b3b" />
            <Box size={[0.2, 0.005, 0.27]} position={[0, 0.01, 0.01]} color="#f2f2f2" />
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} size={[0.13, 0.004, 0.012]} position={[0.02, 0.016, -0.08 + i * 0.06]} color="#555" shadow={false} />
            ))}
          </group>
        </>
      )}
    </group>
  );
}
