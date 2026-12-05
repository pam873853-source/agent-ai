import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET wajib diisi (minimal 32 karakter).");
  return s;
}

/**
 * Kunci AES-256 untuk enkripsi API key.
 * v2 (baru): diturunkan dari ENCRYPTION_KEY — terpisah dari AUTH_SECRET sehingga
 *            rotasi secret sesi tidak merusak key tersimpan.
 * v1 (lama): diturunkan dari AUTH_SECRET — hanya dipakai untuk membaca data lama.
 */
function encryptionKeyRaw() {
  const k = process.env.ENCRYPTION_KEY;
  if (!k || k.length < 32) throw new Error("ENCRYPTION_KEY wajib diisi (minimal 32 karakter).");
  return k;
}
function encKeyV2() {
  return createHash("sha256").update(`agent-ai:enc:v2:${encryptionKeyRaw()}`).digest();
}
function encKeyV1() {
  return createHash("sha256").update(`agent-ai:enc:v1:${secret()}`).digest();
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Enkripsi secret (API key) dengan AES-256-GCM. Format: v2.iv.tag.ciphertext (base64url) */
export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKeyV2(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v2", iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptSecret(payload: string) {
  const [v, iv, tag, ct] = payload.split(".");
  if ((v !== "v1" && v !== "v2") || !iv || !tag || !ct) throw new Error("Format secret tidak valid");
  const d = createDecipheriv("aes-256-gcm", v === "v2" ? encKeyV2() : encKeyV1(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}
