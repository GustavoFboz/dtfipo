import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  nitro: { preset: "node-server" },
  vite: {
    publicDir: ".df-public",
    build: { sourcemap: false },
  },
});
