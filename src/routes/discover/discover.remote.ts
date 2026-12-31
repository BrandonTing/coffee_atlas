import { OPENAI_API_KEY, OPENAI_MODEL } from '$app/env/private';
import { form, getRequestEvent } from '$app/server';
import { Effect, Schema } from 'effect';
import { submission } from '../../lib/server/ai-provider';
import { openAIProvider } from '../../lib/server/openai';

export const discover = form(Schema.toStandardSchemaV1(submission), async ({ message, history }) => {
	const { platform } = getRequestEvent();
	const env = platform?.env ?? (import.meta.env.DEV ? { OPENAI_API_KEY, OPENAI_MODEL } : {});
	const provider = openAIProvider(env);
	return Effect.runPromise(provider.explainBean(message, history).pipe(Effect.match({
		onFailure: ({ _tag }) => {
			if (_tag === 'RateLimited') return { error: '目前提問次數已達上限，請稍後重試。' };
			const error = _tag === 'ProviderNotConfigured'
				? 'AI 尚未設定完成，請先使用手動試算。'
				: '暫時無法回答，請稍後再試或使用手動試算。';
			return { error };
		},
		onSuccess: ({ explanation }) => ({ turn: { message, explanation } })
	})));
});
