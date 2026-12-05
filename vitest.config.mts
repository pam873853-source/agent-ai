import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    env: { AUTH_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ENCRYPTION_KEY: "test-encryption-key-0123456789abcdef0123456789" },
  },
});
