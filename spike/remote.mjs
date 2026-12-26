import { verifyAccess } from "./access.mjs";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const {
  CLOUDFLARE_ACCOUNT_ID: account,
  CLOUDFLARE_API_TOKEN: token,
  ATLAS_ACCESS_EMAIL: owner,
} = process.env;
assert.ok(token && owner && /^[a-f0-9]{32}$/i.test(account));
const name = "coffee-atlas-cf-pr15";
const base = "workers/scripts/" + name;
const [action, revision = "a"] = process.argv.slice(2);
assert.ok(
  ["check", "interrupt", "apply", "verify", "rollback", "destroy"].includes(action) &&
    ["a", "b"].includes(revision),
);
async function api(path, method = "GET", body) {
  const response = await fetch(
    "https://api.cloudflare.com/client/v4/accounts/" + account + "/" + path,
    {
      method,
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  );
  const data = await response.json();
  if (!data.success || data.result_info?.total_pages > 1)
    throw Error(
      "Incomplete inventory or API failure " +
        response.status +
        " " +
        JSON.stringify(data.errors?.map((e) => e.code)),
    );
  return data.result;
}
async function inventory() {
  const workers = await api("workers/scripts"),
    dbs = await api("d1/database");
  assert.ok(
    workers.every((w) => w.id === name) && dbs.every((d) => d.name === name) && dbs.length <= 1,
  );
  console.log("Workers, databases:", workers.length, dbs.length);
  return { worker: workers[0], db: dbs[0] };
}
const state = ".cloudflare/atlas15.json";
mkdirSync(".cloudflare", { recursive: true });
const saved = existsSync(state) ? JSON.parse(readFileSync(state, "utf8")) : null;
let { worker, db } = await inventory();
if (worker || db)
  assert.ok(saved?.account === account && (!db || db.uuid === saved.id), "Unowned fixture");
if (worker) {
  const settings = await api(base + "/settings");
  assert.ok(settings.bindings.some((b) => b.name === "FIXTURE" && b.id === saved.id));
}
if (action === "destroy") {
  if (worker) await api(base, "DELETE");
  if (db) await api("d1/database/" + db.uuid, "DELETE");
  const final = await inventory();
  assert.ok(!final.worker && !final.db);
  rmSync(state, { force: true });
  process.exit(0);
}
const apps = await api("access/apps");
assert.equal(apps.length, 1);
verifyAccess(apps, await api("access/apps/" + apps[0].id + "/policies"), owner);
console.log("Owner-only Access verified");
if (action === "check") process.exit(0);
const cf = resolve("node_modules/.bin/cf");
function cli(args, cwd, live) {
  const env = { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" };
  delete env.ATLAS_ACCESS_EMAIL;
  if (!live) {
    delete env.CLOUDFLARE_ACCOUNT_ID;
    delete env.CLOUDFLARE_API_TOKEN;
  }
  try {
    execFileSync(cf, args, { cwd, env, stdio: "pipe", timeout: 120000 });
  } catch (err) {
    const msg = String(err.stderr || err.stdout)
      .replaceAll(token, "***")
      .replaceAll(account, "***")
      .replaceAll(owner, "***");
    throw Error("cf " + args[0] + " failed " + msg.slice(-650));
  }
}
if (!db && ["apply", "interrupt"].includes(action)) {
  cli(["d1", "create", "--name", name], process.cwd(), true);
  ({ db } = await inventory());
  assert.ok(db?.uuid);
  writeFileSync(state, JSON.stringify({ account, id: db.uuid }), { mode: 0o600 });
}
assert.ok(db);
const sql = async (query) =>
  (await api("d1/database/" + db.uuid + "/query", "POST", { sql: query }))[0].results;
if (action === "interrupt") {
  await sql("CREATE TABLE revision_probe (id INTEGER PRIMARY KEY, marker TEXT)");
  await sql("INSERT INTO revision_probe VALUES (1,'A')");
  console.log("Intentional interruption after D1 checkpoint");
  process.exit(15);
}
if (action === "apply") {
  const dir = mkdtempSync("spike/.local-");
  try {
    for (const file of ["package.json", "fixture.mjs", "wrangler.config.ts"])
      copyFileSync("spike/worker/" + file, dir + "/" + file);
    symlinkSync("../../node_modules", dir + "/node_modules", "dir");
    writeFileSync(
      dir + "/cloudflare.config.ts",
      `
 import {defineConfig} from "cf/config";
 import {candidate} from "../candidate.ts";
 export default defineConfig({worker:{...candidate("15",${JSON.stringify(db.uuid)},"${revision}",${revision === "b"}),workersDev:true}});
 `,
    );
    cli(["build"], dir, false);
    const config = JSON.parse(
      readFileSync(dir + "/.cloudflare/output/v1/workers/default/worker.config.json", "utf8"),
    );
    assert.ok(
      config.name === name &&
        config.workersDev === true &&
        config.previewUrls === false &&
        config.env.FIXTURE.id === db.uuid,
      "Unexpected manifest",
    );
    cli(["deploy", "--prebuilt"], dir, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
if (action === "rollback") {
  const versions = (await api(base + "/versions")).items;
  const first = versions.find((v) => v.number === 1);
  assert.ok(first && versions.length === 2);
  await api(base + "/deployments", "POST", {
    strategy: "percentage",
    versions: [{ version_id: first.id, percentage: 100 }],
  });
}
const { subdomain } = await api("workers/subdomain");
const host = name + "." + subdomain + ".workers.dev";
const routes = await api(base + "/subdomain");
assert.ok(routes.enabled && !routes.previews_enabled);
const [active] = (await api(base + "/deployments")).deployments[0].versions;
assert.equal(active.percentage, 100);
const version = await api(base + "/versions/" + active.version_id);
const bindings = version.resources.bindings;
assert.ok(bindings.some((b) => b.name === "FIXTURE" && b.id === db.uuid));
assert.ok(bindings.some((b) => b.name === "ASSETS" && b.type === "assets"));
assert.equal(bindings.find((b) => b.name === "REVISION")?.text, revision);
assert.equal(
  bindings.some((b) => b.name === "AI_DUMMY"),
  revision === "b",
);
console.log("Active version", version.number, "revision", revision);
for (const path of ["/", "/__fixture", "/favicon.ico"]) {
  const r = await fetch("https://" + host + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
  });
  assert.ok(
    r.status === 302 &&
      new URL(r.headers.get("location")).hostname.endsWith(".cloudflareaccess.com"),
    "Expected Access redirect, received " + r.status,
  );
}
const alt = await fetch("https://" + active.version_id.slice(0, 8) + "-" + host + "/", {
  redirect: "manual",
  signal: AbortSignal.timeout(10000),
});
assert.equal(alt.status, 404);
console.log("Anonymous requests blocked, version URL disabled", host);
if ((await sql("SELECT name FROM sqlite_master WHERE name='revision_probe'")).length) {
  assert.ok((await sql("SELECT marker FROM revision_probe WHERE id=1"))[0]?.marker === "A");
  console.log("D1 checkpoint retained");
}
