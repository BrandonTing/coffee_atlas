import { Context, Effect, Schema } from 'effect';

const message = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(2000));
const explanation = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(6000));
const turn = Schema.Struct({ message, explanation });
export type Turn = typeof turn.Type;

export const submission = Schema.Struct({
	message,
	history: Schema.fromJsonString(Schema.Array(turn).check(Schema.isMaxLength(12)))
});

export const claimFields = [
	'bean', 'roaster', 'country', 'region', 'farm', 'variety', 'processing', 'roast', 'descriptors'
] as const;
export const claimSources = ['label', 'user'] as const;
const detail = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(500));
const claim = Schema.Struct({
	field: Schema.Literals(claimFields),
	source: Schema.Literals(claimSources),
	value: detail
});

export const BeanExplanation = Schema.Struct({
	explanation,
	provenance: Schema.Literal('ai-hypothesis'),
	claims: Schema.Array(claim).check(
		Schema.isMaxLength(claimFields.length),
		Schema.makeFilter((claims) => new Set(claims.map((item) => item.field)).size === claims.length)
	),
	rationale: Schema.Struct({
		origin: detail, variety: detail, processing: detail, roast: detail, brewing: detail
	})
});

export type DiscoveryTurn = Turn & typeof BeanExplanation.Type;

export class AIProvider extends Context.Service<
	AIProvider,
	{
		readonly explainBean: (
			description: string,
			history?: readonly Turn[]
		) => Effect.Effect<
			typeof BeanExplanation.Type,
			{ readonly _tag: 'InvalidAIResponse' }
			| { readonly _tag: 'AIProviderUnavailable' }
			| { readonly _tag: 'RateLimited' }
			| { readonly _tag: 'TimedOut' }
			| { readonly _tag: 'ProviderNotConfigured' }
		>;
	}
>()('coffee-atlas/AIProvider') {}

// These cues are conservative checks on model attribution, not proof of what was printed.
function supportsClaim(text: string, { value, source, field }: typeof claim.Type) {
	for (const sentence of text.split(/[。！？!?\n]/)) {
		const start = sentence.indexOf(value);
		if (start < 0) continue;
		const before = sentence.slice(0, start);
		const clause = before.split(/[，,；;]/).at(-1) ?? '';
		if (/猜|可能|不確定|沒寫|不是|perhaps|guess|maybe/i.test(clause)) continue;
		// “honey” by itself can describe flavour. Require a processing cue.
		if (field === 'processing' && /^(honey|蜜|蜂蜜)$/i.test(value) &&
			!/(處理法?|process(?:ing)?)\s*[:：]?\s*$/i.test(clause)) continue;
		if (source === 'label' && !/包裝|袋上|標籤|標示|label|bag|packaging/i.test(before)) continue;
		return true;
	}
	return false;
}

export function decodeExplanation(response: unknown, message: string, history: readonly Turn[]) {
	const evidence = [message, ...history.map((turn) => turn.message)];
	return Schema.decodeUnknownEffect(BeanExplanation)(response).pipe(
		Effect.filterOrFail(
			({ claims }) => claims.every((item) => evidence.some((text) => supportsClaim(text, item))),
			() => 'Missing evidence'
		),
		Effect.mapError(() => ({ _tag: 'InvalidAIResponse' as const }))
	);
}

export function inMemoryProvider(
	options: { response: unknown } | { unavailable: true }
) {
	return AIProvider.of({
		explainBean: (message, history = []) =>
			'unavailable' in options
				? Effect.fail({ _tag: 'AIProviderUnavailable' as const })
				: decodeExplanation(options.response, message, history)
	});
}
