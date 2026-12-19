import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { DEAD_SAMPLE_VIDEO, SAMPLE_VIDEO } from "@halo/shared";
import { createDb } from "../src/db";
import { seed } from "../src/seed";

it("opening an existing database replaces the dead sample video and leaves other videos alone", () => {
  const dir = mkdtempSync(join(tmpdir(), "halo-"));
  const file = join(dir, "halo.db");
  const old = createDb(file);
  seed(old);
  old.prepare("UPDATE games SET video_url = ?").run(DEAD_SAMPLE_VIDEO);
  old.prepare("UPDATE games SET video_url = 'https://example.com/own.mp4' WHERE id = 'g-1'").run();
  old.close();

  const db = createDb(file);
  const urls = db.prepare("SELECT id, video_url AS url FROM games").all() as { id: string; url: string }[];
  db.close();
  rmSync(dir, { recursive: true });
  expect(urls.find((g) => g.id === "g-1")!.url).toBe("https://example.com/own.mp4");
  expect(urls.filter((g) => g.id !== "g-1").every((g) => g.url === SAMPLE_VIDEO)).toBe(true);
});
