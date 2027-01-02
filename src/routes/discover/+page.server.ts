import { Effect, Result, Schema } from 'effect';
import { database } from '../../lib/server/database';
import type { PageServerLoad } from './$types';

export const load = (async ({ platform, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const store = await database(platform);
	const id = url.searchParams.get('id');
	const recent = await Effect.runPromise(Effect.result(store.recent()));
	const saved = id ? await Effect.runPromise(Effect.result(
		Schema.decodeUnknownEffect(Schema.String.check(Schema.isUUID()))(id).pipe(Effect.flatMap(store.load))
	)) : null;
	return {
		id: id || crypto.randomUUID(), turn: crypto.randomUUID(),
		recent: Result.isSuccess(recent) ? recent.success : [],
		listFailed: Result.isFailure(recent),
		saved: saved && Result.isSuccess(saved) ? saved.success : null,
		failure: saved && Result.isFailure(saved) ? saved.failure._tag : null
	};
}) satisfies PageServerLoad;
