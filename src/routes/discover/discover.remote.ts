import { OPENAI_API_KEY, OPENAI_MODEL } from '$app/env/private';
import { command, form, getRequestEvent, query } from '$app/server';
import { Effect, Result, Schema } from 'effect';
import { photoError } from '../../lib/package-photo';
import { submitTurn } from '../../lib/server/submit-turn';
import { submission, AIProvider } from '../../lib/server/ai-provider';
import { ConversationHistory } from '../../lib/server/history';
import { historyLayer } from '../../lib/server/database';
import { openAIProvider } from '../../lib/server/openai';

export const getRecent = query(async () => {
	const result = await Effect.runPromise(ConversationHistory.pipe(
		Effect.flatMap(store => store.recent()),
		Effect.provide(historyLayer(getRequestEvent().platform)),
		Effect.result
	));
	return {
		id: crypto.randomUUID(), turn: crypto.randomUUID(),
		items: Result.isSuccess(result) ? result.success : null
	};
});

export const getConversation = query(Schema.toStandardSchemaV1(Schema.String), async id => {
	const result = await Effect.runPromise(Effect.gen(function* () {
		const store = yield* ConversationHistory;
		const key = yield* Schema.decodeUnknownEffect(Schema.String.check(Schema.isUUID()))(id);
		return yield* store.load(key);
	}).pipe(Effect.provide(historyLayer(getRequestEvent().platform)), Effect.result));
	return {
		turn: crypto.randomUUID(),
		saved: Result.isSuccess(result) ? result.success : null,
		failure: Result.isFailure(result) ? result.failure._tag : null
	};
});

// SvelteKit sends these query results alongside the mutation response.
async function refreshHistory(id: string) {
	await getConversation(id).refresh();
	await getRecent().refresh();
}

function failure(tag: string) {
	const stale = tag === 'Stale' || tag === 'Missing';
	return { stale, error: stale ? '對話已更新或已刪除。請保留你的修改，再載入最新對話。' : '無法儲存對話，請稍後重試。' };
}

export const removeConversation = command(Schema.toStandardSchemaV1(Schema.Struct({
	id: Schema.String.check(Schema.isUUID()), version: Schema.Int
})), async ({ id, version }) => {
	const result = await Effect.runPromise(ConversationHistory.pipe(
		Effect.flatMap(store => store.remove(id, version)),
		Effect.provide(historyLayer(getRequestEvent().platform)),
		Effect.result
	));
	if (Result.isFailure(result)) return failure(result.failure._tag);
	await refreshHistory(id);
	return null;
});

export const discover = form(Schema.toStandardSchemaV1(submission), async input => {
	const { platform } = getRequestEvent();
	const env = platform?.env ?? (import.meta.env.DEV ? { OPENAI_API_KEY, OPENAI_MODEL } : {});
	const provider = openAIProvider(env);
	const result = await Effect.runPromise(submitTurn(input).pipe(
		Effect.provide(historyLayer(platform)),
		Effect.provideService(AIProvider, provider),
		Effect.result
	));
	if (Result.isFailure(result)) return failure(result.failure._tag);
	await refreshHistory(input.conversation);
	const tag = result.success;
	if (!tag) return { saved: true };
	const error = tag === 'InvalidPhoto' ? photoError
		: tag === 'RateLimited' ? '目前提問次數已達上限，請稍後重試。'
		: tag === 'ProviderNotConfigured' ? 'AI 尚未設定完成，請先使用手動編輯配方。'
		: '暫時無法回答，請稍後再試或使用手動編輯配方。';
	return { error, saved: true };
});
