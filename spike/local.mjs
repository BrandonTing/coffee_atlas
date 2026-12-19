import { Effect } from "effect";
import { readFileSync, copyFileSync, mkdtempSync, symlinkSync, rmSync, existsSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { smoke } from "./smoke.mjs";

const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => stop.abort());
}

async function exercise(state) {
  for (const file of [
    "package.json",
    "cloudflare.config.ts",
    "wrangler.config.ts",
    "fixture.mjs",
  ]) {
    copyFileSync(join("spike/worker", file), join(state, file));
  }
  symlinkSync("../../node_modules", join(state, "node_modules"), "dir");
  const env = { ...process.env, ATLAS_LOCAL: "1", WRANGLER_SEND_METRICS: "false" };
  for (const args of [["build"], ["deploy", "--dry-run"]]) {
    execFileSync("cf", args, { cwd: state, env, stdio: "inherit" });
  }
  const output = join(state, ".cloudflare/output/v1/workers/default");
  const config = JSON.parse(readFileSync(join(output, "worker.config.json"), "utf8"));
  assert.equal(config.workersDev, false);
  assert.equal(config.previewUrls, false);
  assert.equal(config.compatibilityDate, "2026-08-06");
  assert.deepEqual(config.compatibilityFlags, ["nodejs_compat"]);
  assert.equal(config.env.ASSETS.type, "assets");
  assert.equal(config.env.FIXTURE.type, "d1");
  assert.ok(existsSync(join(output, "bundle", config.manifest.mainModule)));
  assert.ok(!existsSync(join(output, "assets", "_worker.js")));
  for (const [pr, revision, mode] of [
    ["15", "a", "deterministic"],
    ["16", "b", "dummy"],
    ["15", "c", "deterministic"],
  ]) {
    stop.signal.throwIfAborted();
    const port = 8790 + Number(pr);
    const origin = "http://127.0.0.1:" + port;
    const server = spawn("cf", ["dev", "--port", String(port)], {
      cwd: state,
      detached: true,
      stdio: "inherit",
      env: {
        ...env,
        PR: pr,
        REVISION: revision,
        AI_DUMMY: mode === "dummy" ? "1" : "0",
        D1_ID: "00000000-0000-4000-8000-0000000000" + pr,
      },
    });
    try {
      for (let n = 0; n < 90; n++) {
        stop.signal.throwIfAborted();
        if (server.exitCode !== null) throw new Error("cf dev stopped");
        if (
          await fetch(origin, { signal: AbortSignal.timeout(2000) }).then(
            () => true,
            () => false,
          )
        )
          break;
        await delay(500);
      }
      console.log(
        pr,
        revision,
        mode,
        await smoke(origin, pr, revision, mode, revision === "c" ? 2 : 1),
      );
    } finally {
      if (server.exitCode === null && server.signalCode === null) {
        const exit = once(server, "exit");
        process.kill(-server.pid, "SIGTERM");
        await exit;
      }
    }
  }
}

const run = Effect.acquireUseRelease(
  Effect.sync(() => mkdtempSync("spike/.local-")),
  (state) => Effect.tryPromise(() => exercise(state)),
  (state) =>
    Effect.sync(() => {
      for (let i = 0; i < 2; i++) {
        rmSync(state, { recursive: true, force: true });
        assert.equal(existsSync(state), false);
      }
    }),
);
await Effect.runPromise(run);
