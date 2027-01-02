import { OPENAI_API_KEY, OPENAI_MODEL } from '$app/env/private';
import { command, form, getRequestEvent } from '$app/server';
import { Effect, Result, Schema } from 'effect';
import { photoError } from '../../lib/package-photo';
import { submitTurn } from '../../lib/server/submit-turn';
import { submission, AIProvider } from '../../lib/server/ai-provider';
import { ConversationHistory } from '../../lib/server/history';
import { historyLayer } from '../../lib/server/database';
import { openAIProvider } from '../../lib/server/openai';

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
	return Result.isFailure(result) ? failure(result.failure._tag) : null;
});

export const discover = form(Schema.toStandardSchemaV1(submission), async input => {
	const { platform } = getRequestEvent();
	const env = platform?.env ?? (import.meta.env.DEV ? { OPENAI_API_KEY, OPENAI_MODEL } : {});
	const provider = openAIProvider(env);
	return Effect.runPromise(submitTurn(input).pipe(
		Effect.provide(historyLayer(platform)),
		Effect.provideService(AIProvider, provider),
		Effect.match({
			onFailure: e => failure(e._tag),
			onSuccess: result => {
				if (!result.providerFailure) return result;
				const tag = result.providerFailure;
				const error = tag === 'InvalidPhoto' ? photoError
					: tag === 'RateLimited' ? '目前提問次數已達上限，請稍後重試。'
					: tag === 'ProviderNotConfigured' ? 'AI 尚未設定完成，請先使用手動編輯配方。'
					: '暫時無法回答，請稍後再試或使用手動編輯配方。';
				return { error, version: result.version };
			}
		})
	));
});
