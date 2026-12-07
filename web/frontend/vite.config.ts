import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "three-vendor": ["three", "@react-three/fiber", "@react-three/drei"],
          "charts-vendor": ["recharts"],
          "motion-vendor": ["framer-motion", "gsap"],
        },
      },
    },
  },
  server: {
    port: 5173,
    // The backend's default CORS origin is http://localhost:5173, so this port
    // is not arbitrary — changing it means changing OBSCURAX_CORS_ORIGINS too.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
});
