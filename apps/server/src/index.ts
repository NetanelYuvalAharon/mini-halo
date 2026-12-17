import { serve } from "@hono/node-server";
import { existsSync } from "node:fs";
import { createDb } from "./db";
import { seed } from "./seed";
import { createApp } from "./app";
import { DB_FILE } from "./paths";

const fresh = !existsSync(DB_FILE);
const db = createDb(DB_FILE);
if (fresh) seed(db);

const { app } = createApp(db);
const port = Number(process.env.PORT ?? 3001);
serve({ fetch: app.fetch, port }, () => console.log(`[api] http://localhost:${port}/api (db: ${DB_FILE})`));
