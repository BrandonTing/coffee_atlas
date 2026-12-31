import { Context, Effect, Schema } from 'effect';

const message = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(2000));
const explanation = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(6000));
const turn = Schema.Struct({ message, explanation });
export type Turn = typeof turn.Type;

export const submission = Schema.Struct({
	message,
	history: Schema.fromJsonString(Schema.Array(turn).check(Schema.isMaxLength(12)))
});

export const BeanExplanation = Schema.Struct({
	explanation,
	provenance: Schema.Literal('ai-hypothesis')
});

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

export function inMemoryProvider(
	options: { response: unknown } | { unavailable: true } = {
		response: {
			explanation: 'A washed coffee may have a clean finish.',
			provenance: 'ai-hypothesis'
		}
	}
) {
	return AIProvider.of({
		explainBean: () =>
			'unavailable' in options
				? Effect.fail({ _tag: 'AIProviderUnavailable' as const })
				: Schema.decodeUnknownEffect(BeanExplanation)(options.response).pipe(
						Effect.mapError(() => ({ _tag: 'InvalidAIResponse' as const }))
					)
	});
}
