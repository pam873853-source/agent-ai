"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { AGENTS_PUBLIC, AGENT_PUBLIC_BY_ID } from "@/config/agent-public";
import type { AgentId } from "@/config/agents";
import { VoxelCharacter, type Pose } from "./VoxelCharacter";
import { Workstation, type Activity } from "./Workstation";
import { Box, damp, FitFov } from "./primitives";

export type LiveAgent = { id: string; status: string; activity: string; enabled: boolean };

export const STATIONS: Record<AgentId, [number, number]> = {
  kelly: [-4, -2.1],
  raka: [0, -2.1],
  liana: [4, -2.1],
  misel: [-4, 1.9],
  bima: [0, 1.9],
  dimas: [4, 1.9],
};
const SEAT_ROT = Math.PI / 2; // karakter menghadap -X
const BACK_AISLE_Z = -3.65;
const SPOTS = [
  { x: 6.3, face: Math.PI },
  { x: -1.9, face: Math.PI },
  { x: -6.2, face: Math.PI },
];
const DEFAULT_CAM = new THREE.Vector3(7.4, 7.2, 9.6);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.4, 0);

function statusToActivity(s: string): Activity {
  if (s === "WORKING") return "active";
  if (s === "THINKING") return "thinking";
  if (s === "ERROR") return "error";
  return "idle";
}

function labelFor(a: LiveAgent | undefined, fallbackActivity: string) {
  if (!a) return "CONNECTING";
  if (!a.enabled) return "DISABLED";
  if (a.status === "WORKING") return a.activity || fallbackActivity;
  if (a.status === "THINKING") return "THINKING";
  if (a.status === "ERROR") return "ERROR";
  return "IDLE";
}

/** Satu agent: workstation + karakter + label aktivitas + logika jalan-jalan saat idle. */
function AgentActor({
  id, live, selected, onSelect, onHover, walkTo, onWalkDone, reduced, anchorRef,
}: {
  id: AgentId; live?: LiveAgent; selected: boolean; onSelect: (id: AgentId) => void; onHover: (id: AgentId | null) => void;
  walkTo: number | null; onWalkDone: () => void; reduced: boolean; anchorRef: (o: THREE.Object3D | null) => void;
}) {
  const meta = AGENT_PUBLIC_BY_ID[id];
  const [sx, sz] = STATIONS[id];
  const actor = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const status = live?.status ?? "IDLE";
  const [phase, setPhase] = useState<"seat" | "walk" | "pause">("seat");
  const path = useRef<THREE.Vector3[]>([]);
  const leg = useRef(0);
  const pauseUntil = useRef(0);
  const returning = useRef(false);
  const [success, setSuccess] = useState(false);
  const prevStatus = useRef(status);

  // animasi "success" singkat ketika task nyata selesai (WORKING/THINKING → IDLE)
  useEffect(() => {
    const was = prevStatus.current;
    prevStatus.current = status;
    if ((was === "WORKING" || was === "THINKING") && status === "IDLE") {
      setSuccess(true);
      const t = setTimeout(() => setSuccess(false), 2600);
      return () => clearTimeout(t);
    }
  }, [status]);

  // mulai berjalan ke titik tujuan (hanya saat idle)
  useEffect(() => {
    if (walkTo === null || phase !== "seat") return;
    const spot = SPOTS[walkTo];
    const aisleX = sx + 1.15;
    path.current = [
      new THREE.Vector3(aisleX, 0, sz),
      new THREE.Vector3(aisleX, 0, BACK_AISLE_Z),
      new THREE.Vector3(spot.x, 0, BACK_AISLE_Z),
    ];
    leg.current = 0;
    returning.current = false;
    setPhase("walk");
  }, [walkTo, phase, sx, sz]);

  // jika agent mendapat task atau dipilih saat berjalan, langsung kembali ke kursi
  useEffect(() => {
    if (phase !== "seat" && (status !== "IDLE" || selected)) {
      actor.current?.position.set(sx, 0, sz);
      setPhase("seat");
      onWalkDone();
    }
  }, [status, selected, phase, sx, sz, onWalkDone]);

  useFrame((state, dtRaw) => {
    const g = actor.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.05);
    if (phase === "walk") {
      const target = path.current[leg.current];
      const d = new THREE.Vector3().subVectors(target, g.position);
      d.y = 0;
      const dist = d.length();
      const step = 1.35 * dt;
      if (dist <= step) {
        g.position.copy(target);
        leg.current++;
        if (leg.current >= path.current.length) {
          if (!returning.current) {
            pauseUntil.current = state.clock.elapsedTime + 2.6;
            setPhase("pause");
          } else {
            g.position.set(sx, 0, sz);
            setPhase("seat");
            onWalkDone();
          }
        }
      } else {
        d.normalize();
        g.position.addScaledVector(d, step);
        const want = Math.atan2(-d.x, -d.z);
        g.rotation.y = lerpAngle(g.rotation.y, want, 1 - Math.exp(-dt * 10));
      }
    } else if (phase === "pause") {
      g.rotation.y = lerpAngle(g.rotation.y, 0, 1 - Math.exp(-dt * 6));
      if (state.clock.elapsedTime > pauseUntil.current) {
        returning.current = true;
        path.current = [...path.current].reverse().slice(1).concat([new THREE.Vector3(sx, 0, sz)]);
        leg.current = 0;
        setPhase("walk");
      }
    } else {
      let want = SEAT_ROT;
      if (selected) {
        const dx = camera.position.x - g.position.x;
        const dz = camera.position.z - g.position.z;
        want = Math.atan2(-dx, -dz); // menoleh ke kamera
      }
      g.rotation.y = lerpAngle(g.rotation.y, want, 1 - Math.exp(-dt * 5));
      g.position.x = damp(g.position.x, sx, 8, dt);
      g.position.z = damp(g.position.z, sz, 8, dt);
    }
  });

  let pose: Pose = "idle";
  if (phase === "walk") pose = "walking";
  else if (phase === "pause") pose = "idle";
  else if (selected) pose = "talking";
  else if (status === "WORKING") pose = id === "kelly" ? "talking" : "typing";
  else if (status === "THINKING") pose = "thinking";
  else if (status === "ERROR") pose = "error";
  else if (success) pose = "success";

  return (
    <group>
      <group position={[sx, 0, sz]} rotation={[0, SEAT_ROT, 0]}>
        <group
          onClick={(e) => { e.stopPropagation(); onSelect(id); }}
          onPointerOver={(e) => { e.stopPropagation(); onHover(id); }}
          onPointerOut={() => onHover(null)}
        >
          <Workstation desk={meta.look.desk} activity={live?.enabled === false ? "idle" : statusToActivity(status)} reduced={reduced} />
        </group>
      </group>
      <group ref={actor} position={[sx, 0, sz]} rotation={[0, SEAT_ROT, 0]}
        onClick={(e) => { e.stopPropagation(); onSelect(id); }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(id); }}
        onPointerOut={() => onHover(null)}
      >
        <VoxelCharacter look={meta.look} pose={pose} seated={phase === "seat"} hood={id === "raka"} reduced={reduced} seed={AGENTS_PUBLIC.findIndex((a) => a.id === id)} />
        <object3D ref={anchorRef} position={[0, phase === "seat" ? 2.05 : 2.3, 0]} />
      </group>
    </group>
  );
}

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Lingkungan kantor: lantai, dinding, jendela, papan tulis, mesin kopi, tanaman. */
function Environment() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[17, 11]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.92} />
      </mesh>
      {/* garis lantai */}
      {Array.from({ length: 9 }, (_, i) => (
        <Box key={`gx${i}`} size={[0.012, 0.002, 11]} position={[-8 + i * 2, 0.002, 0]} color="#1b1b1b" shadow={false} />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={`gz${i}`} size={[17, 0.002, 0.012]} position={[0, 0.002, -5 + i * 2]} color="#1b1b1b" shadow={false} />
      ))}
      {/* karpet area kerja */}
      <Box size={[13.2, 0.01, 7.6]} position={[0, 0.006, -0.1]} color="#202020" shadow={false} />
      {/* dinding belakang & kiri */}
      <Box size={[17, 3.4, 0.2]} position={[0, 1.7, -5.5]} color="#1c1c1c" rough={0.95} />
      <Box size={[0.2, 3.4, 11]} position={[-8.5, 1.7, 0]} color="#141414" rough={0.95} />
      <Box size={[17, 0.12, 0.24]} position={[0, 0.06, -5.38]} color="#0e0e0e" shadow={false} />
      {/* jendela bercahaya */}
      {[-5.6, -2.8, 2.8, 5.6].map((x) => (
        <group key={x} position={[x, 2.05, -5.39]}>
          <Box size={[2.1, 1.3, 0.04]} color="#202020" emissive="#ffffff" ei={0.12} shadow={false} />
          <Box size={[0.04, 1.3, 0.06]} color="#0b0b0b" shadow={false} />
          <Box size={[2.1, 0.04, 0.06]} color="#0b0b0b" shadow={false} />
        </group>
      ))}
      {/* papan tulis */}
      <group position={[-1.9, 1.75, -5.37]}>
        <Box size={[2.4, 1.2, 0.05]} color="#e9e9e9" rough={0.3} emissive="#ffffff" ei={0.05} />
        <Box size={[0.9, 0.04, 0.01]} position={[-0.55, 0.35, 0.03]} color="#2a2a2a" shadow={false} />
        <Box size={[0.6, 0.04, 0.01]} position={[-0.7, 0.2, 0.03]} color="#2a2a2a" shadow={false} />
        <Box size={[0.5, 0.35, 0.01]} position={[0.55, 0.15, 0.03]} color="#d0d0d0" shadow={false} />
        <Box size={[1.6, 0.03, 0.01]} position={[0, -0.25, 0.03]} color="#3a3a3a" shadow={false} />
      </group>
      {/* mesin kopi */}
      <group position={[6.3, 0, -4.95]}>
        <Box size={[1.2, 0.9, 0.6]} position={[0, 0.45, 0]} color="#1c1c1c" />
        <Box size={[0.4, 0.5, 0.36]} position={[-0.2, 1.15, 0]} color="#d9d9d9" metal={0.4} rough={0.35} />
        <Box size={[0.08, 0.05, 0.02]} position={[-0.2, 1.25, 0.19]} color="#fff" emissive="#ffffff" ei={1} shadow={false} />
        <Box size={[0.1, 0.12, 0.1]} position={[0.3, 0.96, 0.05]} color="#f0f0f0" />
      </group>
      {/* dispenser + tanaman */}
      <group position={[-6.2, 0, -4.9]}>
        <Box size={[0.5, 1.0, 0.5]} position={[0, 0.5, 0]} color="#e0e0e0" />
        <Box size={[0.36, 0.45, 0.36]} position={[0, 1.24, 0]} color="#cfd8dc" opacity={0.55} rough={0.1} />
      </group>
      {[[-7.7, -4.6], [7.7, -4.6], [-7.7, 4.6], [7.7, 4.5]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <Box size={[0.5, 0.5, 0.5]} position={[0, 0.25, 0]} color="#2b2b2b" />
          <Box size={[0.6, 0.5, 0.6]} position={[0, 0.8, 0]} color="#3d3d3d" />
          <Box size={[0.42, 0.42, 0.42]} position={[0.05, 1.22, 0]} color="#4a4a4a" />
          <Box size={[0.28, 0.3, 0.28]} position={[-0.06, 1.5, 0.05]} color="#585858" />
        </group>
      ))}
    </group>
  );
}

/** Animasi kamera halus menuju agent yang dipilih; user tetap bisa memutar kamera. */
function CameraRig({ focus, controls }: { focus: AgentId | null; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  useEffect(() => {
    if (focus) {
      const [x, z] = STATIONS[focus];
      goal.current = { pos: new THREE.Vector3(x + 2.1, 2.7, z + 3.2), target: new THREE.Vector3(x - 0.2, 1.1, z) };
    } else {
      goal.current = { pos: DEFAULT_CAM.clone(), target: DEFAULT_TARGET.clone() };
    }
    const c = controls.current;
    const cancel = () => (goal.current = null);
    c?.addEventListener("start", cancel);
    return () => c?.removeEventListener("start", cancel);
  }, [focus, controls]);
  useFrame((_, dt) => {
    const g = goal.current;
    const c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3.2);
    camera.position.lerp(g.pos, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceTo(g.pos) < 0.02 && c.target.distanceTo(g.target) < 0.02) goal.current = null;
  });
  return null;
}

/**
 * Memproyeksikan posisi 3D anchor setiap karakter ke koordinat layar dan
 * menggerakkan label DOM (overlay) langsung via style — tanpa re-render React.
 */
function LabelProjector({ anchors, els }: { anchors: React.RefObject<Partial<Record<AgentId, THREE.Object3D | null>>>; els: React.RefObject<Partial<Record<AgentId, HTMLDivElement | null>>> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const t = Math.tan((cam.fov * Math.PI) / 360);
    for (const a of AGENTS_PUBLIC) {
      const o = anchors.current?.[a.id];
      const el = els.current?.[a.id];
      if (!o || !el) continue;
      o.getWorldPosition(v);
      const dist = cam.position.distanceTo(v);
      v.project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) { el.style.opacity = "0"; continue; }
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const sc = Math.min(1.25, Math.max(0.72, 4 / (dist * t)));
      el.style.opacity = "1";
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
      el.style.zIndex = String(1000 - Math.round(dist * 10));
    }
  });
  return null;
}

/** Membatasi FPS (mis. 30 fps di mobile) memakai frameloop="demand". */
function FrameLimiter({ fps }: { fps: number }) {
  const { invalidate } = useThree();
  useEffect(() => {
    const id = setInterval(() => invalidate(), 1000 / fps);
    return () => clearInterval(id);
  }, [fps, invalidate]);
  return null;
}

export type OfficeSceneProps = {
  agents: LiveAgent[];
  selected: AgentId | null;
  onSelect: (id: AgentId | null) => void;
  mobile: boolean;
  reduced: boolean;
  paused: boolean;
  compact?: boolean;
};

export default function OfficeScene({ agents, selected, onSelect, mobile, reduced, paused, compact }: OfficeSceneProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const [hovered, setHovered] = useState<AgentId | null>(null);
  const byId = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a])), [agents]);
  const [walkers, setWalkers] = useState<Partial<Record<AgentId, number>>>({});

  // penjadwal jalan-jalan: hanya agent yang benar-benar IDLE (bukan simulasi kerja)
  useEffect(() => {
    if (reduced || paused) return;
    const id = setInterval(() => {
      setWalkers((w) => {
        const max = mobile ? 1 : 2;
        if (Object.keys(w).length >= max) return w;
        const idle = AGENTS_PUBLIC.filter((a) => (byId[a.id]?.status ?? "IDLE") === "IDLE" && byId[a.id]?.enabled !== false && w[a.id] === undefined && a.id !== selected);
        if (!idle.length || Math.random() < 0.35) return w;
        const pick = idle[Math.floor(Math.random() * idle.length)];
        const used = new Set(Object.values(w));
        const free = SPOTS.map((_, i) => i).filter((i) => !used.has(i));
        if (!free.length) return w;
        return { ...w, [pick.id]: free[Math.floor(Math.random() * free.length)] };
      });
    }, 7000);
    return () => clearInterval(id);
  }, [reduced, paused, mobile, byId, selected]);

  const doneFns = useMemo(
    () => Object.fromEntries(AGENTS_PUBLIC.map((a) => [a.id, () => setWalkers((w) => { if (w[a.id] === undefined) return w; const n = { ...w }; delete n[a.id]; return n; })])) as Record<AgentId, () => void>,
    [],
  );

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "";
    return () => { document.body.style.cursor = ""; };
  }, [hovered]);

  const frameloop = paused ? "never" : mobile || reduced ? "demand" : "always";
  const anchors = useRef<Partial<Record<AgentId, THREE.Object3D | null>>>({});
  const labelEls = useRef<Partial<Record<AgentId, HTMLDivElement | null>>>({});
  const anchorFns = useMemo(() => Object.fromEntries(AGENTS_PUBLIC.map((a) => [a.id, (o: THREE.Object3D | null) => { anchors.current[a.id] = o; }])) as Record<AgentId, (o: THREE.Object3D | null) => void>, []);

  return (
    <div className="relative h-full w-full">
    <Canvas
      shadows={!mobile}
      dpr={mobile ? [1, 1.25] : [1, 1.75]}
      frameloop={frameloop}
      camera={{ position: DEFAULT_CAM.toArray(), fov: compact ? 40 : 36, near: 0.1, far: 80 }}
      gl={{ antialias: !mobile, powerPreference: "high-performance" }}
      onPointerMissed={() => onSelect(null)}
      aria-label="Kantor virtual 3D enam pekerja AI"
    >
      {frameloop === "demand" && !paused && <FrameLimiter fps={reduced ? 12 : 30} />}
      <FitFov baseFov={compact ? 40 : 36} refAspect={1.25} maxFov={66} />
      <color attach="background" args={["#0a0a0a"]} />
      <fog attach="fog" args={["#0a0a0a", 20, 38]} />
      <ambientLight intensity={0.7} />
      <hemisphereLight args={["#ffffff", "#262626", 0.8]} />
      <directionalLight
        position={[6, 11, 7]}
        intensity={2.1}
        castShadow={!mobile}
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0004}
        shadow-radius={4}
      />
      <pointLight position={[-5, 3.2, 3]} intensity={14} distance={16} color="#f2f2f2" />
      <pointLight position={[3, 3.4, -1]} intensity={12} distance={14} color="#ffffff" />
      <Environment />
      {AGENTS_PUBLIC.map((a) => (
        <AgentActor
          key={a.id}
          id={a.id}
          live={byId[a.id]}
          selected={selected === a.id}
          onSelect={(id) => onSelect(id)}
          onHover={setHovered}
          walkTo={walkers[a.id] ?? null}
          onWalkDone={doneFns[a.id]}
          reduced={reduced}
          anchorRef={anchorFns[a.id]}
        />
      ))}
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={3.5}
        maxDistance={22}
        minPolarAngle={0.35}
        maxPolarAngle={1.32}
        enableZoom={!compact}
        rotateSpeed={0.6}
        target={DEFAULT_TARGET.toArray()}
      />
      <CameraRig focus={selected} controls={controls} />
      <LabelProjector anchors={anchors} els={labelEls} />
    </Canvas>
    <div aria-hidden className={`pointer-events-none absolute inset-0 isolate z-[1] overflow-hidden transition-opacity ${selected && mobile ? "opacity-0" : ""}`}>
      {AGENTS_PUBLIC.map((a) => {
        const live = byId[a.id];
        const status = live?.status ?? "IDLE";
        const hi = selected === a.id || hovered === a.id;
        const tone = status === "ERROR" ? "bg-red-300" : status === "WORKING" ? "bg-white" : status === "THINKING" ? "bg-neutral-300" : "bg-neutral-600";
        return (
          <div key={a.id} ref={(el) => { labelEls.current[a.id] = el; }} className="absolute left-0 top-0 opacity-0 will-change-transform">
            <div className={`whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide shadow-lg transition-colors ${hi ? "border-white/60 bg-white text-black" : "border-white/15 bg-black/75 text-white backdrop-blur"}`}>
              <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${hi ? "bg-black" : tone} ${status !== "IDLE" ? "pulse-dot" : ""}`} />
              {a.name} — {labelFor(live, a.activity)}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}
