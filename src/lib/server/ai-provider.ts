import { preferences } from '../brew-preferences.ts';
import { Context, Effect, Schema } from 'effect';
import { levels, ranges, recipeIssue, recipeKeys, respectsEdits, stageKeys } from '../recipe.ts';

const message = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(2000));
const explanation = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(6000));
const turn = Schema.Struct({ message, explanation });
export type Turn = typeof turn.Type;

export const claimFields = [
	'bean', 'roaster', 'country', 'region', 'farm', 'variety', 'processing', 'roast', 'descriptors'
] as const;
export const claimSources = ['label', 'user'] as const;
const detail = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(500));
const claim = Schema.Struct({
	source: Schema.Literals(claimSources),
	value: detail
});

const stage = Schema.Struct({
	target: Schema.Number, range: Schema.Literals(ranges),
	level: Schema.Literals(levels), agitation: detail
});
export const recipeFields = Schema.Struct({
	dose: Schema.Number, water: Schema.Number, ice: Schema.Number, temperature: Schema.Number,
	grind: detail, bloomSeconds: Schema.Number, stages: Schema.Array(stage),
	minSeconds: Schema.Number, maxSeconds: Schema.Number, reason: explanation
});

export const Recipe = recipeFields.check(Schema.makeFilter((value) => !recipeIssue(value)));

const brewing = Schema.Struct({
	previous: Schema.NullOr(Recipe), current: Schema.NullOr(Recipe), revise: Schema.Boolean,
	preferences,
	fixed: Schema.Struct({
		fields: Schema.Array(Schema.Literals(recipeKeys)).check(Schema.isMaxLength(recipeKeys.length)),
		stages: Schema.Array(Schema.Array(Schema.Literals(stageKeys)).check(Schema.isMaxLength(stageKeys.length)))
			.check(Schema.isMaxLength(10))
	})
});
export type Brewing = typeof brewing.Type;

export const submission = Schema.Struct({
	message,
	brewing: Schema.fromJsonString(brewing),
	history: Schema.fromJsonString(Schema.Array(turn).check(Schema.isMaxLength(12)))
});

const override = Schema.Struct({
	field: Schema.Literals([...recipeKeys, ...stageKeys]),
	stage: Schema.NullOr(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 9 }))),
	quote: detail
});

export const BeanExplanation = Schema.Struct({
	overrides: Schema.Array(override).check(Schema.isMaxLength(50)),
	explanation,
	recipe: Schema.NullOr(Recipe),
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
			history?: readonly Turn[],
			brewing?: Brewing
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

// Only the latest chat message can supersede an edit. A batch revision has no new instructions.
function remainingEdits(brewing: Brewing, answer: typeof BeanExplanation.Type, message: string) {
	const { fixed } = brewing;
	if (brewing.revise || !answer.overrides.length) return fixed;
	const retained = (field: typeof override.Type['field'], stage: number | null) =>
		!answer.overrides.some(change => {
			if (change.field !== field || change.stage !== stage || !message.includes(change.quote)) return false;
			if (field !== 'dose') return true;
			const numbers = change.quote.normalize('NFKC').match(/\d+(?:\.\d+)?/g);
			return numbers?.some(value => Number(value) === answer.recipe?.dose);
		});
	return {
		fields: fixed.fields.filter(field => retained(field, null)),
		stages: fixed.stages.map((keys, i) => keys.filter(key => retained(key, i)))
	};
}

export function decodeExplanation(response: unknown, message: string, history: readonly Turn[], brewing?: Brewing) {
	const evidence = [message, ...history.map((turn) => turn.message)];
	return Schema.decodeUnknownEffect(BeanExplanation)(response).pipe(
		Effect.mapError(() => ({ _tag: 'InvalidAIResponse' as const })),
		Effect.flatMap((answer) => {
			const next = answer.recipe;
			if ((brewing?.revise && !next) || (next && brewing?.current &&
				!respectsEdits(brewing.current, next, remainingEdits(brewing, answer, message)))) {
				return Effect.fail({ _tag: 'InvalidAIResponse' as const });
			}
			// Check quoted wording only. Interpretation and user confirmation are separate.
			const claims = { ...answer.claims };
			for (const field of claimFields) {
				const item = claims[field];
				if (item && !evidence.some((text) => text.includes(item.value))) {
					claims[field] = null;
				}
			}
			return Effect.succeed({ ...answer, claims });
		})
	);
}

export function inMemoryProvider(
	options: { response: unknown } | { unavailable: true }
) {
	return AIProvider.of({
		explainBean: (message, history = [], brewing) =>
			'unavailable' in options
				? Effect.fail({ _tag: 'AIProviderUnavailable' as const })
				: decodeExplanation(options.response, message, history, brewing)
	});
}
