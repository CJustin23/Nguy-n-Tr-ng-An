import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    fileParallelism: false,
    include: ["tests/**/*.test.ts"],
    testTimeout: 20000,
    env: {
      DATABASE_URL: "file:./test.db",
      JWT_SECRET: "smartdine-test-jwt-secret-key-2026-min32chars",
      AI_PROVIDER_MODE: "deterministic",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
