import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Ports are overridable so the e2e run can use its own servers and database.
const port = Number(process.env.ADMIN_PORT ?? 5174);
const api = process.env.API_URL ?? "http://localhost:3001";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port, strictPort: true, proxy: { "/api": api } },
});
