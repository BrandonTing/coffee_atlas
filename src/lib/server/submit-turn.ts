import { Effect, Result } from 'effect';
import { supportsClaim } from '../bean-evidence.ts';
import { AIProvider, type DiscoveryTurn, type submission } from './ai-provider.ts';
import { ConversationHistory } from './history.ts';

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

export function submitTurn(input: typeof submission.Type) {
	const { message, conversation, version, turnId, recipe, brewing, photo } = input;
	const { active, ...context } = brewing;
	const plan = { ...context, current: active || context.revise ? recipe : null };
	return Effect.gen(function* () {
		const store = yield* ConversationHistory;
		const saved = yield* store.begin(conversation, version, turnId, {
			message, photo: !!photo,
			plan: plan.current ? { current: plan.current, revise: plan.revise, previous: plan.previous, fixed: plan.fixed } : null
		});
		if (saved.replay) return { turn: saved.replay, version: saved.version };
		const history = selectHistory((yield* store.load(conversation)).turns);
		const provider = yield* AIProvider;
		const result = yield* Effect.result(provider.explainBean(message, history, plan, { photo }));
		if (Result.isFailure(result)) return { providerFailure: result.failure._tag, version: saved.version };
		const turn = { message, ...result.success, fixed: result.success.fixed ?? plan.fixed };
		return { turn, version: yield* store.complete(conversation, saved.version, turnId, turn) };
	});
}
