export function verifyAccess(apps, policies, owner) {
  const [app] = apps;
  const [rule] = policies;
  if (
    !owner ||
    apps.length !== 1 ||
    app.type !== "self_hosted" ||
    app.destinations?.length !== 1 ||
    app.destinations[0].type !== "all_workers" ||
    app.public_paths?.length ||
    app.path_overrides?.length ||
    policies.length !== 1 ||
    rule.decision !== "allow" ||
    rule.include?.length !== 1 ||
    rule.include[0].email?.email !== owner
  ) {
    throw Error("Expected one owner-only Access policy for all Workers");
  }
}
