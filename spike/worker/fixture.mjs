import app from "../../.svelte-kit/cloudflare/_worker.js";

export default {
  async fetch(request, env, context) {
    if (new URL(request.url).pathname !== "/__fixture") return app.fetch(request, env, context);
    if (request.method !== "POST" || request.headers.get("x-atlas-fixture") !== "1") {
      return new Response(null, { status: 404 });
    }
    // A shared or accidentally rebound database keeps its first owner.
    const db = env.FIXTURE;
    await db.exec(
      "CREATE TABLE IF NOT EXISTS fixture (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, visits INTEGER NOT NULL)",
    );
    await db
      .prepare(
        "INSERT INTO fixture VALUES (1, ?, 1) ON CONFLICT(id) DO UPDATE SET visits = visits + 1",
      )
      .bind(env.OWNER)
      .run();
    const { owner, visits } = await db
      .prepare("SELECT owner, visits FROM fixture WHERE id = 1")
      .first();
    return Response.json({
      owner,
      visits,
      revision: env.REVISION,
      mode: env.AI_DUMMY === "dummy-only" ? "dummy" : "deterministic",
      binding: env.MARKER === "dummy-server-marker",
    });
  },
};
