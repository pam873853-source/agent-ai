import { describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret, sha256, safeEqual } from "@/lib/security/crypto";
import { sanitizeRelPath, isIgnored } from "@/lib/storage/paths";
import { assertPublicUrl } from "@/lib/security/ssrf";

describe("crypto", () => {
  it("AES-256-GCM roundtrip and ciphertext never contains plaintext", () => {
    const key = "sk-ant-test-1234567890";
    const enc = encryptSecret(key);
    expect(enc).not.toContain(key);
    expect(decryptSecret(enc)).toBe(key);
  });
  it("tampered ciphertext is rejected", () => {
    const enc = encryptSecret("secret-value-xyz").split(".");
    enc[3] = enc[3].slice(0, -2) + (enc[3].endsWith("A") ? "BB" : "AA");
    expect(() => decryptSecret(enc.join("."))).toThrow();
  });
  it("new ciphertext uses v2 (ENCRYPTION_KEY)", () => {
    expect(encryptSecret("abc-123-456-789").startsWith("v2.")).toBe(true);
  });
  it("sha256 / safeEqual", () => {
    expect(sha256("a")).toHaveLength(64);
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
  });
});

describe("path sanitizing (zip-slip)", () => {
  it.each(["../etc/passwd", "/etc/passwd", "a/../../b", "C:\\windows\\x", "a/\0b"])("rejects %s", (p) => expect(sanitizeRelPath(p)).toBeNull());
  it("normalizes valid paths", () => expect(sanitizeRelPath("./src//app/page.tsx")).toBe("src/app/page.tsx"));
  it("ignores node_modules", () => expect(isIgnored("node_modules/react/index.js")).toBe(true));
});

describe("SSRF guard", () => {
  it.each(["http://127.0.0.1", "http://localhost:3000", "http://169.254.169.254/latest", "http://10.0.0.1", "file:///etc/passwd"])("blocks %s", async (u) => {
    await expect(assertPublicUrl(u)).rejects.toThrow();
  });
});
