import { defineConfig, devices } from "@playwright/test";
import { join } from "node:path";

// The e2e run gets its own API, apps and database (fresh seed every run),
// on ports next to the dev ones, so it never touches your dev data or servers.
const API = 3101;
const HALO = 5273;
const ADMIN = 5274;
const env = { HALO_DB: join(__dirname, ".data", "halo-e2e.db"), API_URL: `http://localhost:${API}` };

export default defineConfig({
  testDir: ".",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // Safe in parallel: the a11y pages only read (as the Lions), config-live edits only the Hawks.
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  outputDir: ".data/results",
  use: { trace: "retain-on-failure", ...devices["Desktop Chrome"] },
  webServer: [
    {
      command: "pnpm --filter @halo/server seed --force && pnpm --filter @halo/server start",
      url: `http://localhost:${API}/api/health`,
      env: { ...env, PORT: String(API) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "pnpm --filter @halo/halo dev",
      url: `http://localhost:${HALO}`,
      env: { ...env, HALO_PORT: String(HALO) },
      reuseExistingServer: false,
    },
    {
      command: "pnpm --filter @halo/admin dev",
      url: `http://localhost:${ADMIN}`,
      env: { ...env, ADMIN_PORT: String(ADMIN) },
      reuseExistingServer: false,
    },
  ],
  metadata: { HALO: `http://localhost:${HALO}`, ADMIN: `http://localhost:${ADMIN}` },
});

export const URLS = { halo: `http://localhost:${HALO}`, admin: `http://localhost:${ADMIN}` };
