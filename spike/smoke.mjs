import assert from "node:assert/strict";

export async function smoke(origin, pr, revision, mode, visits, headers = {}) {
  const request = async (path, method = "GET") => {
    const url = new URL(path, origin);
    assert.equal(url.origin, origin);
    const response = await fetch(url, {
      method,
      headers: { ...headers, "x-atlas-fixture": "1" },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, 200, path);
    const body = await response.text();
    assert.ok(!body.includes("dummy-server-marker"), "server binding leaked");
    return { body, type: response.headers.get("content-type") };
  };
  const { body } = await request("/");
  assert.match(body, /<title>Coffee Atlas<\/title>/);
  const css = body.match(/href="([^"]*\/immutable\/assets\/[^"]+\.[\w-]+\.css)"/)?.[1];
  assert.ok(css);
  assert.match((await request(css)).type, /^text\/css/);
  const fixture = JSON.parse((await request("/__fixture", "POST")).body);
  assert.deepEqual(fixture, {
    owner: "coffee-atlas-cf-pr" + pr,
    revision,
    mode,
    visits,
    binding: true,
  });
  return css;
}
