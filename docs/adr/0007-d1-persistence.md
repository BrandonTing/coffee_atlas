# Store private brewing history in D1

For [#4](https://github.com/BrandonTing/coffee_atlas/issues/4), choose one Alchemy-managed production D1 database, subject to a local integration check. The owner's devices need the same history. Transient images leave us with structured data and text that fit the existing Workers deployment and shared $0 infrastructure target. Use local emulation and isolated test databases.

Use relational keys for identity, links and searchable fields. Keep immutable recipe snapshots, nested pour details and provenance together as schema-validated JSON where read together. A favorite may predate bean confirmation or any brew. Preserve confirmed records and the snapshots they depend on independently of deletable conversations.

Introduce Effect services around product operations as needed. Verify `@effect/sql-d1` first and evaluate Drizzle only if the adapter fails a required check. Run a disposable probe in Workers emulation before the first product slice. Check decoding, typed failures, atomic rollback, duplicate retries and stale writes. Record the results here.

Commit SQL migrations from the first persistence change. Write SQL by hand with Effect or generate it with Drizzle Kit if the fallback is needed. Alchemy owns applied migration history. Check fresh installation, upgrade with existing data and repeat application. Document any deployment behavior that local emulation cannot verify.

A confirmation must commit all its linked records together. Use a stable confirmation ID so a retry after a lost response returns the same result. Reject reuse with different content. Check versions on conflicting edits so a stale device cannot silently replace newer data.
