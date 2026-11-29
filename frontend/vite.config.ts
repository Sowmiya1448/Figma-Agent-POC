import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api and /health are forwarded to the backend, so the browser never needs CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4317",
      "/health": "http://localhost:4317"
    }
  }
});
