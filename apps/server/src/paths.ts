import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const DB_FILE = process.env.HALO_DB ?? join(dirname(fileURLToPath(import.meta.url)), "..", "halo.db");
