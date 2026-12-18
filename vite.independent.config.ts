import {lstatSync, readdirSync} from "node:fs";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Nitro can also copy the conventional public/ directory independently of
// Vite's publicDir. Only build in a clean, restricted staging tree.
if (process.env.VITE_DF_TARGET === "commercial") {
  const env = process.env;
  if (env.VITE_DF_INDEPENDENT !== "true" ||
      env.VITE_DF_PUBLIC_ORIGIN !== "https://arcovya.com.br" ||
      env.VITE_SUPABASE_URL !== "https://xasbsslwzwdqfswgdxoh.supabase.co" ||
      !env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")) {
    throw new Error("ARCOVYA_COMMERCIAL_ORIGIN_MISMATCH");
  }
  for (const dir of ["public", ".df-public"]) {
    const files = readdirSync(dir).sort();
    if (!lstatSync(dir).isDirectory() ||
        files.join("|") !== "favicon.ico|icon-512.png|manifest.webmanifest" ||
        !files.every(name => lstatSync(dir+"/"+name).isFile())) {
      throw new Error("ARCOVYA_UNEXPECTED_PUBLIC_FILES");
    }
  }
}

export default defineConfig({
  nitro: { preset: "node-server" },
  vite: {
    publicDir: ".df-public",
    build: { sourcemap: false },
  },
});
