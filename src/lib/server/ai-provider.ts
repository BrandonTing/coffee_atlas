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
	source: Schema.Literals(claimSources),
	value: detail
});

export const BeanExplanation = Schema.Struct({
	explanation,
	provenance: Schema.Literal('ai-hypothesis'),
	claims: Schema.Record(Schema.Literals(claimFields), Schema.NullOr(claim)),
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

export function decodeExplanation(response: unknown, message: string, history: readonly Turn[]) {
	const evidence = [message, ...history.map((turn) => turn.message)];
	return Schema.decodeUnknownEffect(BeanExplanation)(response).pipe(
		Effect.mapError(() => ({ _tag: 'InvalidAIResponse' as const })),
		Effect.map((answer) => {
			// Check quoted wording only. Interpretation and user confirmation are separate.
			const claims = { ...answer.claims };
			for (const field of claimFields) {
				const item = claims[field];
				if (item && !evidence.some((text) => text.includes(item.value))) {
					claims[field] = null;
				}
			}
			return { ...answer, claims };
		})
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
