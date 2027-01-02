import test from 'node:test';
import assert from 'node:assert/strict';
import { Effect } from 'effect';
import { localDatabase } from '../deployment/local-db.mjs';
import { ConversationHistory } from '../src/lib/server/history.ts';
import { historyLayer } from '../src/lib/server/database.ts';

function history(db) {
	return Effect.runPromise(Effect.provide(ConversationHistory, historyLayer({ env: { DB: db } })));
}

test('missing production D1 binding fails through the typed channel', async () => {
	const program = Effect.provide(ConversationHistory, historyLayer());
	assert.deepEqual(await Effect.runPromise(Effect.flip(program)), { _tag: 'MissingD1Binding' });
});

test('a submitted turn is durable before inference and competing edits cannot replace it', async t => {
	const { db, dispose } = await localDatabase();
	t.after(dispose);
	const store = await history(db);
	const id = crypto.randomUUID();
	const input = { message: 'Kenya', photo: true, plan: null };
	const turn = crypto.randomUUID();
	await Effect.runPromise(store.begin(id, 0, turn, input));
	const resumed = await history(db);
	const saved = await Effect.runPromise(resumed.load(id));
	assert.deepEqual(saved.pending, { ...input, turn });
	assert.equal(saved.version, 1);
	assert.equal((await Effect.runPromise(Effect.flip(store.begin(id, 0, crypto.randomUUID(), input))))._tag, 'Stale');
	assert.equal((await Effect.runPromise(store.load(id))).version, 1);
});

test('a completed response can be replayed once without appending, stale deletion fails', async t => {
	const { db, dispose } = await localDatabase();
	t.after(dispose);
	const store = await history(db);
	const id = crypto.randomUUID();
	const key = crypto.randomUUID();
	const input = { message: 'Kenya', photo: false, plan: null };
	const answer = {
		message: 'Kenya', explanation: 'Possibly washed', provenance: 'ai-hypothesis', recipe: null,
		fixed: { fields: [], stages: [] }, overrides: [],
		claims: { bean: null, roaster: null, country: null, region: null, farm: null, variety: null, processing: null, roast: null, descriptors: null },
		rationale: { origin: '?', variety: '?', processing: '?', roast: '?', brewing: '?' }
	};
	await Effect.runPromise(store.begin(id, 0, key, input));
	await Effect.runPromise(store.complete(id, 1, key, answer));
	assert.deepEqual((await Effect.runPromise(store.begin(id, 0, key, input))).replay, answer);
	assert.equal((await Effect.runPromise(Effect.flip(store.begin(id, 0, key, { ...input, message: 'Other' }))))._tag, 'Stale');
	await Effect.runPromise(store.begin(id, 2, crypto.randomUUID(), input));
	assert.equal((await Effect.runPromise(Effect.flip(store.remove(id, 2))))._tag, 'Stale');
	assert.equal((await Effect.runPromise(store.load(id))).turns.length, 1);
	await Effect.runPromise(store.remove(id, 3));
	assert.equal((await Effect.runPromise(Effect.flip(store.load(id))))._tag, 'Missing');
});

test('malformed stored data is distinct from missing history and an unavailable database', async t => {
	const { db, dispose } = await localDatabase();
	t.after(dispose);
	const store = await history(db);
	const id = crypto.randomUUID();
	await Effect.runPromise(store.begin(id, 0, crypto.randomUUID(), { message: 'Kenya', photo: false, plan: null }));
	// Simulate an incompatible snapshot left by a previous app version.
	await db.prepare("UPDATE turns SET plan = '{}'").run();
	assert.equal((await Effect.runPromise(Effect.flip(store.load(id))))._tag, 'SchemaError');
	await db.prepare('DROP TABLE turns').run();
	assert.equal((await Effect.runPromise(Effect.flip(store.load(id))))._tag, 'Storage');
});
