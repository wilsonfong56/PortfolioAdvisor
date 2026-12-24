import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the Flask API runs on :5050 (`python -m backend.app`);
// on Vercel both are served from one origin, so the app always calls /api/...
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:5050" } },
});
