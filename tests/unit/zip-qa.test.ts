import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { extractZipSafe, buildZip } from "@/lib/storage/zip";
import { runStaticChecks } from "@/lib/qa/static";

describe("extractZipSafe", () => {
  it("extracts text files and strips a single root folder or keeps structure", () => {
    const z = zipSync({ "proj/index.html": strToU8("<h1>x</h1>"), "proj/app.js": strToU8("console.log(1)") });
    const r = extractZipSafe(z);
    expect(r.files.map((f) => f.path).sort().join(",")).toMatch(/app\.js/);
    expect(r.files).toHaveLength(2);
  });
  it("skips traversal entries and dangerous binaries", () => {
    const z = zipSync({ "../evil.js": strToU8("x"), "ok.js": strToU8("1"), "bad.exe": strToU8("MZ") });
    const r = extractZipSafe(z);
    expect(r.files.map((f) => f.path)).toEqual(["ok.js"]);
    expect(r.skipped.length).toBeGreaterThanOrEqual(1);
  });
  it("buildZip produces a readable archive", () => {
    const buf = buildZip("demo", [{ path: "a.txt", content: "hello" }]);
    expect(buf.byteLength).toBeGreaterThan(20);
  });
});

describe("runStaticChecks (Dimas)", () => {
  it("detects JS syntax errors", () => {
    const r = runStaticChecks([{ path: "main.js", content: "function x( {" }]);
    expect(r.errors).toBeGreaterThan(0);
  });
  it("passes valid code", () => {
    const r = runStaticChecks([{ path: "main.ts", content: "export const a: number = 1;\n" }]);
    expect(r.errors).toBe(0);
  });
});
