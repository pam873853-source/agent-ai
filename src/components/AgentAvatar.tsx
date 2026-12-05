import { AGENT_PUBLIC_BY_ID } from "@/config/agent-public";
import type { AgentId } from "@/config/agents";

/** Avatar pixel-art 2D kecil (wajah voxel) berdasarkan warna karakter 3D. */
export function AgentAvatar({ id, size = 32, className = "" }: { id: string; size?: number; className?: string }) {
  const a = AGENT_PUBLIC_BY_ID[id as AgentId];
  if (!a) {
    return <div className={`grid shrink-0 place-items-center rounded-lg border border-line bg-elevated font-mono text-[10px] text-muted ${className}`} style={{ width: size, height: size }}>SYS</div>;
  }
  const { hair, skin, shirt, accessory } = a.look;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={`shrink-0 rounded-lg border border-line bg-[#1a1a1a] ${className}`} shapeRendering="crispEdges" aria-label={a.name} role="img">
      <rect x="3" y="12" width="10" height="4" fill={shirt} />
      <rect x="4" y="3" width="8" height="8" fill={skin} />
      <rect x="4" y="2" width="8" height="2" fill={hair} />
      <rect x="3" y="3" width="1" height="4" fill={hair} />
      <rect x="12" y="3" width="1" height="4" fill={hair} />
      <rect x="5" y="6" width="2" height="2" fill="#0a0a0a" />
      <rect x="9" y="6" width="2" height="2" fill="#0a0a0a" />
      <rect x="7" y="9" width="2" height="1" fill="#3a2420" />
      {accessory === "glasses" && <><rect x="4" y="5" width="8" height="1" fill="#050505" /></>}
      {accessory === "headset" && <><rect x="3" y="1" width="10" height="1" fill="#eee" /><rect x="2" y="6" width="2" height="3" fill="#111" /><rect x="12" y="6" width="2" height="3" fill="#111" /></>}
      {accessory === "cap" && <><rect x="3" y="1" width="10" height="2" fill="#e0e0e0" /><rect x="2" y="3" width="5" height="1" fill="#e0e0e0" /></>}
      {accessory === "tie" && <rect x="7" y="12" width="2" height="4" fill="#111" />}
      {accessory === "badge" && <rect x="10" y="13" width="2" height="2" fill="#fff" />}
    </svg>
  );
}
