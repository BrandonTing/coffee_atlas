import assert from "node:assert/strict";
import test from "node:test";
import { candidate } from "./candidate.ts";

test("each PR gets a private Worker and an explicit fixture database", () => {
  const id = "12345678-1234-4234-8234-123456789abc";
  const config = candidate("15", id);
  assert.equal(config.name, "coffee-atlas-cf-pr15");
  assert.equal(config.workersDev, false);
  assert.equal(config.previewUrls, false);
  assert.deepEqual(config.env.FIXTURE, { type: "d1", name: config.name, id });
  assert.throws(() => candidate("01", id));
  assert.throws(() => candidate("15", ""));
});

test("ordinary config loading cannot silently target an account", async () => {
  await assert.rejects(import("./worker/cloudflare.config.ts"), /local spike only/);
});
