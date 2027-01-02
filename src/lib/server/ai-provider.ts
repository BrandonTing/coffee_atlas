import { hasDiscoveryInput } from '../discovery-input.ts';
import { supportsClaim } from '../bean-evidence.ts';
import { PackagePhoto } from '../package-photo.ts';
import { preferences } from '../brew-preferences.ts';
import { Context, Effect, Schema } from 'effect';
import { Recipe, recipeKeys, overrideKeys, stageKeys } from '../recipe.ts';

const message = Schema.Trim.check(Schema.isMaxLength(2000));
const explanation = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(6000));

export const claimFields = [
	'bean', 'roaster', 'country', 'region', 'farm', 'variety', 'processing', 'roast', 'descriptors'
] as const;
export const claimSources = ['label', 'user', 'photo'] as const;
const detail = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(500));
const reading = Schema.Struct({ field: Schema.Literals(claimFields), value: detail });
export const turn = Schema.Struct({
	message, explanation,
	readings: Schema.optional(Schema.Array(reading).check(Schema.isMaxLength(claimFields.length)))
}).check(Schema.makeFilter(({ message, readings }) => !!message || !!readings));
export type Turn = typeof turn.Type;
type Options = { photo?: File };

const claim = Schema.Struct({
	source: Schema.Literals(claimSources),
	value: detail
});

export const context = Schema.Struct({
	previous: Schema.NullOr(Recipe), revise: Schema.Boolean,
	preferences,
	fixed: Schema.Struct({
		fields: Schema.Array(Schema.Literals(recipeKeys)).check(Schema.isMaxLength(recipeKeys.length)),
		stages: Schema.Array(Schema.Array(Schema.Literals(stageKeys)).check(Schema.isMaxLength(stageKeys.length)))
			.check(Schema.isMaxLength(10))
	})
});
export type Brewing = typeof context.Type & { readonly current: typeof Recipe.Type | null };

export const submission = Schema.Struct({
	message,
	photo: Schema.optional(PackagePhoto),
	recipe: Recipe,
	brewing: Schema.fromJsonString(Schema.Struct({ ...context.fields, active: Schema.Boolean })),
	conversation: Schema.String.check(Schema.isUUID()),
	turnId: Schema.String.check(Schema.isUUID()),
	version: Schema.NumberFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0))
}).check(Schema.makeFilter(({ message, photo }) => hasDiscoveryInput(message, photo)));

const override = Schema.Struct({
	field: Schema.Literals(overrideKeys),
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

type Answer = typeof BeanExplanation.Type & { fixed?: Brewing['fixed']; readings?: Turn['readings'] };
export type DiscoveryTurn = Turn & Answer;

export class AIProvider extends Context.Service<
	AIProvider,
	{
		readonly explainBean: (
			description: string,
			history?: readonly Turn[],
			brewing?: Brewing,
			options?: Options
		) => Effect.Effect<
			Answer,
			{ readonly _tag: 'InvalidPhoto' }
			| { readonly _tag: 'InvalidAIResponse' }
			| { readonly _tag: 'AIProviderUnavailable' }
			| { readonly _tag: 'RateLimited' }
			| { readonly _tag: 'TimedOut' }
			| { readonly _tag: 'ProviderNotConfigured' }
		>;
	}
>()('coffee-atlas/AIProvider') {}

// A revised plan can insert or remove pours. Match protected pours in order,
// keeping the bloom separate and all edits on a given pour together.
function reconcileEdits(brewing: Brewing, answer: Answer, message: string): Brewing['fixed'] | null {
	const { current, fixed } = brewing;
	const next = answer.recipe;
	if (!next) return brewing.revise ? null : fixed;
	const instructions = brewing.revise ? [] : answer.overrides.filter(change => message.includes(change.quote));
	const requested = (field: typeof override.Type['field'], stage: number | null = null) =>
		instructions.some(change => {
			if (change.field !== field || change.stage !== stage) return false;
			if (field !== 'dose') return true;
			const numbers = change.quote.normalize('NFKC').match(/\d+(?:\.\d+)?/g);
			return numbers?.some(value => Number(value) === next.dose);
		});

	const fields = new Set(fixed.fields);
	if (requested('restructure')) fields.delete('pours');
	if (requested('pours')) fields.add('pours');
	if (!current) return { fields: [...fields], stages: [] };

	const respectsFields = [...fields].every(key => requested(key) || (key === 'pours'
		? current.stages.length === next.stages.length
		: current[key] === next[key]));
	if (!respectsFields) return null;

	const stages = next.stages.map((): Brewing['fixed']['stages'][number] => []);
	let lastMatch = -1;
	for (const [index, keys] of fixed.stages.entries()) {
		if (!keys.length) continue;
		const original = current.stages[index];
		if (!original) return null;
		// Repeated values (e.g. two 70% ranges) must not move a marker on an unchanged layout.
		const sameLayout = current.stages.length === next.stages.length;
		const match = next.stages.findIndex((candidate, i) => {
			const aligned = sameLayout ? i === index : (index === 0) === (i === 0);
			return aligned && i > lastMatch &&
				keys.every(key => requested(key, index) || candidate[key] === original[key]);
		});
		if (match < 0) return null;
		stages[match] = keys;
		lastMatch = match;
	}
	return { fields: [...fields], stages };
}

export function decodeExplanation(response: unknown, message: string, history: readonly Turn[], brewing?: Brewing, options?: Options) {
	return Schema.decodeUnknownEffect(BeanExplanation)(response).pipe(
		Effect.mapError(() => ({ _tag: 'InvalidAIResponse' as const })),
		Effect.flatMap((answer) => {
			const fixed = brewing && reconcileEdits(brewing, answer, message);
			if (fixed === null) return Effect.fail({ _tag: 'InvalidAIResponse' as const });
			// Check quoted wording only. Interpretation and user confirmation are separate.
			const claims = { ...answer.claims };
			const readings: (typeof reading.Type)[] = [];
			for (const field of claimFields) {
				const item = claims[field];
				if (!item || history.some(turn => supportsClaim(turn, field, item))) continue;
				if (item.source === 'photo' && options?.photo) {
					// Keep the first supporting turn when another upload repeats a reading.
					readings.push({ field, value: item.value });
				} else if (item.source === 'photo' || !message.includes(item.value)) {
					claims[field] = null;
				}
			}
			return Effect.succeed({
				...answer, claims, ...(fixed && { fixed }), ...(options?.photo && { readings })
			});
		})
	);
}

export function inMemoryProvider(
	stub: { response: unknown } | { unavailable: true }
) {
	return AIProvider.of({
		explainBean: (message, history = [], brewing, options) =>
			'unavailable' in stub
				? Effect.fail({ _tag: 'AIProviderUnavailable' as const })
				: decodeExplanation(stub.response, message, history, brewing, options)
	});
}
