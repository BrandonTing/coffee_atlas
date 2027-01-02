import { OPENAI_API_KEY, OPENAI_MODEL } from '$app/env/private';
import { command, form, getRequestEvent } from '$app/server';
import { Effect, Result, Schema } from 'effect';
import { photoError } from '../../lib/package-photo';
import { supportsClaim } from '../../lib/bean-evidence';
import { submission, type DiscoveryTurn } from '../../lib/server/ai-provider';
import { database } from '../../lib/server/database';
import { openAIProvider } from '../../lib/server/openai';

// Keep the original description and the evidence behind the latest claims.
// Fill the remaining slots with recent discussion, in chronological order.
function selectHistory(turns: readonly DiscoveryTurn[]) {
	const selected = new Set([0]);
	for (const [field, claim] of Object.entries(turns.at(-1)?.claims ?? {})) {
		if (!claim) continue;
		const index = turns.findLastIndex(turn => supportsClaim(turn, field, claim));
		if (index >= 0) selected.add(index);
	}
	for (let i = turns.length - 1; selected.size < 12 && i >= 0; i--) selected.add(i);
	return turns
		.filter((_, index) => selected.has(index))
		.map(({ message, explanation, readings }) => ({ message, explanation, readings }));
}

function failure(tag: string) {
	const stale = tag === 'Stale' || tag === 'Missing';
	return { stale, error: stale ? '對話已更新或已刪除。請保留你的修改，再載入最新對話。' : '無法儲存對話，請稍後重試。' };
}

export const removeConversation = command(Schema.toStandardSchemaV1(Schema.Struct({
	id: Schema.String.check(Schema.isUUID()), version: Schema.Int
})), async ({ id, version }) => {
	const store = await database(getRequestEvent().platform);
	const result = await Effect.runPromise(Effect.result(store.remove(id, version)));
	return Result.isFailure(result) ? failure(result.failure._tag) : null;
});

export const discover = form(Schema.toStandardSchemaV1(submission), async ({ message, conversation, version, turnId, recipe, brewing, photo }) => {
	const { active, ...context } = brewing;
	const { platform } = getRequestEvent();
	const store = await database(platform);
	const env = platform?.env ?? (import.meta.env.DEV ? { OPENAI_API_KEY, OPENAI_MODEL } : {});
	const provider = openAIProvider(env);
	const plan = { ...context, current: active || context.revise ? recipe : null };
	return Effect.runPromise(Effect.gen(function* () {
		const saved = yield* store.begin(conversation, version, turnId, {
			message, photo: !!photo,
			plan: plan.current ? { current: plan.current, previous: plan.previous, fixed: plan.fixed } : null
		});
		if (saved.replay) return { turn: saved.replay, version: saved.version };
		const history = selectHistory((yield* store.load(conversation)).turns);
		const result = yield* Effect.result(provider.explainBean(message, history, plan, { photo }));
		if (Result.isFailure(result)) {
			const tag = result.failure._tag;
			const error = tag === 'InvalidPhoto' ? photoError
				: tag === 'RateLimited' ? '目前提問次數已達上限，請稍後重試。'
				: tag === 'ProviderNotConfigured' ? 'AI 尚未設定完成，請先使用手動編輯配方。'
				: '暫時無法回答，請稍後再試或使用手動編輯配方。';
			return { error, version: saved.version };
		}
		const turn = { message, ...result.success, fixed: result.success.fixed ?? plan.fixed };
		return { turn, version: yield* store.complete(conversation, saved.version, turnId, turn) };
	}).pipe(Effect.match({ onFailure: e => failure(e._tag), onSuccess: value => value })));
});
