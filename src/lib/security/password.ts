import { hash, verify } from "@node-rs/argon2";

// Argon2id (algorithm: 2), parameter mengikuti rekomendasi OWASP
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 as const };

export function hashPassword(pw: string) {
  return hash(pw, OPTS);
}

export async function verifyPassword(hashStr: string, pw: string) {
  try {
    return await verify(hashStr, pw);
  } catch {
    return false;
  }
}

// Hash dummy untuk menyamakan waktu respons ketika user tidak ditemukan
let dummy: string | null = null;
export async function dummyVerify(pw: string) {
  dummy ??= await hash("dummy-password-for-timing", OPTS);
  await verifyPassword(dummy, pw);
  return false;
}
