import { describe, expect, it } from "vitest";
import { routeMessage } from "@/agents/router";

describe("routeMessage (Auto Agent Mode)", () => {
  it("bug fixing → Liana", () => expect(routeMessage("Tolong perbaiki error TypeError di halaman login").agentId).toBe("liana"));
  it("frontend → Raka", () => expect(routeMessage("Buat komponen React navbar dengan Tailwind").agentId).toBe("raka"));
  it("backend → Bima", () => expect(routeMessage("Rancang REST API dan database PostgreSQL untuk produk").agentId).toBe("bima"));
  it("design → Misel", () => expect(routeMessage("Buat desain UI/UX dan palet warna untuk aplikasi kasir").agentId).not.toBe("raka"));
  it("URL testing → Dimas with url", () => {
    const r = routeMessage("Tolong uji website https://example.com");
    expect(r.agentId).toBe("dimas");
    expect(r.url).toBe("https://example.com");
  });
  it("whole project → Kelly pipeline", () => {
    const r = routeMessage("Buatkan website toko online lengkap dengan keranjang belanja");
    expect(r.mode).toBe("pipeline");
    expect(r.agentId).toBe("kelly");
  });
  it("ZIP upload → Liana", () => expect(routeMessage("ini proyek saya", { hasZip: true }).agentId).toBe("liana"));
});
