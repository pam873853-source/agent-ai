"use client";

import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";

/** Satu geometri kubus dipakai ulang untuk semua voxel (hemat memori GPU). */
export const BOX = new THREE.BoxGeometry(1, 1, 1);

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: { emissive?: string; ei?: number; rough?: number; metal?: number; opacity?: number } = {}) {
  const key = `${color}|${opts.emissive ?? ""}|${opts.ei ?? 0}|${opts.rough ?? 0.85}|${opts.metal ?? 0}|${opts.opacity ?? 1}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.85,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0, 0, 0),
      emissiveIntensity: opts.ei ?? 0,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
    });
    cache.set(key, m);
  }
  return m;
}

type BoxProps = Omit<ThreeElements["mesh"], "scale"> & {
  size: [number, number, number];
  color: string;
  emissive?: string;
  ei?: number;
  rough?: number;
  metal?: number;
  opacity?: number;
  shadow?: boolean;
};

export function Box({ size, color, emissive, ei, rough, metal, opacity, shadow = true, ...rest }: BoxProps) {
  return <mesh geometry={BOX} scale={size} material={mat(color, { emissive, ei, rough, metal, opacity })} castShadow={shadow} receiveShadow {...rest} />;
}

export const damp = (cur: number, target: number, lambda: number, dt: number) => THREE.MathUtils.damp(cur, target, lambda, dt);
