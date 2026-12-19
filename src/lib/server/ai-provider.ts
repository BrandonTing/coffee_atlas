import { Context, Effect, Schema } from 'effect';

const BeanExplanation = Schema.Struct({
	explanation: Schema.NonEmptyString,
	provenance: Schema.Literal('ai-hypothesis')
});

export class AIProvider extends Context.Service<
	AIProvider,
	{
		readonly explainBean: (
			description: string
		) => Effect.Effect<
			typeof BeanExplanation.Type,
			{ readonly _tag: 'InvalidAIResponse' } | { readonly _tag: 'AIProviderUnavailable' }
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
