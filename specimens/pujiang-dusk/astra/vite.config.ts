import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "./",
  assetsInclude: ["**/*.hdr"],
  plugins: [react()],
  build: {
    target: "es2022",
    assetsInlineLimit: 4000000,
    chunkSizeWarningLimit: 4200,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
