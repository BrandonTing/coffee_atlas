import { OPENAI_API_KEY, OPENAI_MODEL } from '$app/env/private';
import { fail } from '@sveltejs/kit';
import { Effect, Schema } from 'effect';
import { submission } from '../../lib/server/ai-provider';
import { openAIProvider } from '../../lib/server/openai';
import type { Actions } from './$types';

export const actions = {
	default: async ({ request, platform }) => {
		const fields = await request.formData();
		const text = fields.get('message');
		const input = Schema.decodeUnknownOption(submission)({
			message: typeof text === 'string' ? text.trim() : null,
			history: fields.get('history')
		});
		if (input._tag === 'None') return fail(400, { error: '請確認對話內容，並輸入 1 到 2000 字。' });
		const { message, history } = input.value;
		const env = platform?.env ?? (import.meta.env.DEV ? { OPENAI_API_KEY, OPENAI_MODEL } : {});
		const provider = openAIProvider(env);
		return Effect.runPromise(provider.explainBean(message, history).pipe(Effect.match({
			onFailure: ({ _tag }) => {
				if (_tag === 'RateLimited') return fail(429, { error: '目前提問次數已達上限，請稍後重試。' });
				const error = _tag === 'ProviderNotConfigured'
					? 'AI 尚未設定完成，請先使用手動試算。'
					: '暫時無法回答，請稍後再試或使用手動試算。';
				return fail(503, { error });
			},
			onSuccess: ({ explanation }) => ({ turn: { message, explanation } })
		})));
	}
} satisfies Actions;
