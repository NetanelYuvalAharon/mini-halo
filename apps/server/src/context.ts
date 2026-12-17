import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { User } from "@halo/shared";
import type { z } from "zod";
import type { DB } from "./db";
import type { Store } from "./store";
import type { Bus } from "./events";
import type { Mutate } from "./audit";

export type AppEnv = { Variables: { user: User } };

export interface Deps {
  db: DB;
  store: Store;
  bus: Bus;
  mutate: Mutate;
}

export async function parseBody<S extends z.ZodTypeAny>(c: Context, schema: S): Promise<z.infer<S>> {
  const raw = await c.req.json().catch(() => {
    throw new HTTPException(400, { message: "Body must be JSON" });
  });
  const res = schema.safeParse(raw);
  if (!res.success) {
    throw new HTTPException(400, { message: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
  }
  return res.data;
}
