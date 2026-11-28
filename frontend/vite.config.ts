import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import svgr from "vite-plugin-svgr";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), svgr()],
  server: {
    port: 4000,
  },
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": new URL("./app", import.meta.url).pathname,
    },
  },
  optimizeDeps: { exclude: ["maplibre-gl"] },
});
