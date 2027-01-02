import { Effect, Result, Schema } from 'effect';
import { historyLayer } from '../../lib/server/database';
import { ConversationHistory } from '../../lib/server/history';
import type { PageServerLoad } from './$types';

export const load = (async ({ platform, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const id = url.searchParams.get('id');
	const identity = { id: id || crypto.randomUUID(), turn: crypto.randomUUID() };
	return Effect.runPromise(Effect.gen(function* () {
		const store = yield* ConversationHistory;
		const recent = yield* Effect.result(store.recent());
		const saved = id ? yield* Effect.result(
			Schema.decodeUnknownEffect(Schema.String.check(Schema.isUUID()))(id).pipe(Effect.flatMap(store.load))
		) : null;
		return {
			...identity,
			recent: Result.isSuccess(recent) ? recent.success : [],
			listFailed: Result.isFailure(recent),
			saved: saved && Result.isSuccess(saved) ? saved.success : null,
			failure: saved && Result.isFailure(saved) ? saved.failure._tag : null
		};
	}).pipe(
		Effect.provide(historyLayer(platform)),
		Effect.catch(error => Effect.succeed({
			...identity, recent: [], listFailed: true, saved: null, failure: id ? error._tag : null
		}))
	));
}) satisfies PageServerLoad;
