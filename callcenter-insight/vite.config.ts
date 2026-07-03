// vite.config.ts

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(({ mode }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    hmr: { overlay: false },
    proxy: {
      "/api": {
        target: "http://84.241.51.65:3001",
        changeOrigin: true,
        secure: false,
      },
      "/uploads": {
        target: "http://84.241.51.65:3001",
        changeOrigin: true,
        secure: false,
      },
      "/socket.io": {
        target: "http://84.241.51.65:3001",
        ws: true,
        changeOrigin: true,
      },
      // 🔥 پروکسی برای GapGPT (هوش مصنوعی)
      "/gapgpt": {
        target: "https://api.gapgpt.app/v1",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/gapgpt/, ""),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            // از environment variable استفاده کن
            const apiKey = process.env.VITE_GAPGPT_API_KEY || "sk-LO4REWd5Rc6RVFc2AupaD6wRDw6YToXKlukomctA2frL44tq";
            proxyReq.setHeader("Authorization", `Bearer ${apiKey}`);
            console.log("[Proxy gapgpt] ✅ Authorization header added.");
          });
          proxy.on("error", (err) => {
            console.error("[Proxy Error]", err);
          });
        },
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
}));