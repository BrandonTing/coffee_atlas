import { defineConfig } from "cf/config";
import { candidate } from "../candidate.ts";

if (
  process.env.ATLAS_LOCAL !== "1" ||
  Object.keys(process.env).some((key) =>
    /^(CLOUDFLARE|CF)_(API_TOKEN|API_KEY|ACCOUNT_ID)$/.test(key),
  )
) {
  throw new Error("local spike only");
}

export default defineConfig({
  worker: candidate(
    process.env.PR ?? "15",
    process.env.D1_ID ?? "00000000-0000-4000-8000-000000000015",
    process.env.REVISION,
    process.env.AI_DUMMY === "1",
  ),
});
