import { bindings } from "cf/config";

export function candidate(pr: string, id: string, revision = "local", dummy = false) {
  if (!/^[1-9]\d{0,8}$/.test(pr) || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    throw new Error("Invalid PR or D1 ID");
  }
  const name = "coffee-atlas-cf-pr" + pr;
  return {
    name,
    workersDev: false,
    previewUrls: false,
    compatibilityDate: "2026-08-06",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./fixture.mjs",
    env: {
      ASSETS: bindings.assets(),
      OWNER: bindings.text(name),
      REVISION: bindings.text(revision),
      MARKER: bindings.text("dummy-server-marker"),
      ...(dummy ? { AI_DUMMY: bindings.text("dummy-only") } : {}),
      FIXTURE: bindings.d1({ name, id }),
    },
  };
}
