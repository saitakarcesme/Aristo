import { nitro } from "nitro/vite";
import { resolve } from "node:path";
import vinext from "vinext";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vinext(), nitro({ preset: "vercel" })],
  resolve: {
    alias: {
      tailwindcss: resolve("node_modules/tailwindcss/index.css"),
    },
  },
});
