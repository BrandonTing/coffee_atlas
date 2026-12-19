import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apply } from 'alchemy/Apply';
import * as HttpClient from 'effect/http/HttpClient';
import { AlchemyContext } from 'alchemy/AlchemyContext';
import { stack } from './stack.mjs';
import { Stage } from 'alchemy';
import * as Effect from 'effect/Effect';
import { layer } from '@effect/platform-node/NodeServices';
import assert from 'node:assert/strict';
import * as Plan from 'alchemy/Plan';
const dotAlchemy = await mkdtemp(join(tmpdir(), 'atlas-alchemy-'));
try {
	await Effect.runPromise(
		Effect.gen(function* () {
			const compiled = yield* stack('deterministic');
			const { Site, Fixture } = compiled.resources;
			assert.deepEqual(Site.Props.compatibility, { date: '2026-08-06', flags: ['nodejs_compat'] });
			assert.equal(Site.Props.env.DB.FQN, Fixture.FQN);
			assert.deepEqual(Site.Props.workersDev, { enabled: false, previewsEnabled: false });
			const plan = yield* Plan.make(compiled).pipe(Effect.provide(compiled.services));
			assert.deepEqual(
				Plan.describePlan(plan)
					.resources.map((r) => [r.resourceType, r.providerMode, r.action])
					.sort(),
				[
					['Cloudflare.D1Database', 'local', 'create'],
					['Cloudflare.Worker', 'local', 'create']
				]
			);
			yield* apply(plan).pipe(Effect.provide(compiled.services));
			for (const mode of ['dummy', 'deterministic']) {
				const revision = yield* stack(mode);
				const update = yield* Plan.make(revision).pipe(Effect.provide(revision.services));
				const rows = Plan.describePlan(update).resources;
				assert.equal(rows.find((r) => r.fqn === 'Fixture').action, 'noop');
				assert.ok(rows.every((r) => r.providerMode === 'local'));
				assert.equal(rows.find((r) => r.fqn === 'Site').action, 'update');
				yield* apply(update).pipe(Effect.provide(revision.services));
			}
			for (const expected of [2, 0]) {
				const recovered = yield* stack('deterministic');
				const destroy = yield* Plan.destroy({ name: compiled.name, stage: compiled.stage }).pipe(
					Effect.provide(recovered.services)
				);
				const rows = Plan.describePlan(destroy).resources;
				assert.equal(rows.length, expected);
				for (const row of rows) {
					assert.equal(row.providerMode, 'local');
					assert.equal(row.action, 'delete');
				}
				yield* apply(destroy).pipe(Effect.provide(recovered.services));
			}
		}).pipe(
			Effect.provideService(
				HttpClient.HttpClient,
				HttpClient.make(() => Effect.die('Offline only'))
			),
			Effect.provideService(AlchemyContext, { dev: true, adopt: false, dotAlchemy }),
			Effect.provideService(Stage, 'pr15'),
			Effect.provide(layer),
			Effect.scoped
		)
	);
} finally {
	await rm(dotAlchemy, { recursive: true, force: true });
}
