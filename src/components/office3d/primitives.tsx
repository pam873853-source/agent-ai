"use client";
import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";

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

/**
 * Menjaga lebar pandang horizontal tetap sama di layar sempit (mobile/portrait):
 * jika aspect < refAspect, FOV vertikal diperbesar agar karakter di tepi tidak terpotong.
 */
export function FitFov({ baseFov, refAspect = 1.6, maxFov = 78 }: { baseFov: number; refAspect?: number; maxFov?: number }) {
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = size.width / Math.max(1, size.height);
  const rad = (baseFov * Math.PI) / 180;
  const target = aspect >= refAspect ? baseFov : Math.min(maxFov, (2 * Math.atan(Math.tan(rad / 2) * (refAspect / aspect)) * 180) / Math.PI);
  useEffect(() => { invalidate(); }, [target, invalidate]);
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - target) > 0.01) {
      cam.fov = target;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}
