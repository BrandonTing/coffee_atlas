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
const detail = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(500));
const claim = Schema.Struct({
	field: Schema.Literals(claimFields),
	source: Schema.Literals(['label', 'user']),
	value: detail
});

export const BeanExplanation = Schema.Struct({
	explanation,
	provenance: Schema.Literal('ai-hypothesis'),
	claims: Schema.Array(claim).check(Schema.isMaxLength(claimFields.length),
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

// Only the brewer's messages can supply quoted evidence. Earlier AI prose cannot.
export function decodeExplanation(response: unknown, message: string, history: readonly Turn[]) {
	const evidence = [message, ...history.map((turn) => turn.message)];
	return Schema.decodeUnknownEffect(BeanExplanation)(response).pipe(
		Effect.filterOrFail(
			({ claims }) => {
				const descriptors = claims.find((item) => item.field === 'descriptors')?.value;
				// Reserve one occurrence for the descriptor. A process like “honey”
				// needs separate support, even when the two values are identical.
				const descriptorIndex = evidence.findIndex((text) => descriptors && text.includes(descriptors));
				return claims.every(({ field, value }) => {
					if (field === 'processing' && descriptors && descriptors.includes(value)) {
						return evidence.some((text, index) => {
							if (index !== descriptorIndex) return text.includes(value);
							const start = text.indexOf(descriptors);
							return text.slice(0, start).includes(value) ||
								text.slice(start + descriptors.length).includes(value);
						});
					}
					return evidence.some((text) => text.includes(value));
				});
			},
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
