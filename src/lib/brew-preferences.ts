import { Effect, Schema } from 'effect';
import { Dose } from './recipe.ts';

const preference = Schema.String.check(Schema.isMaxLength(120));
export const preferences = Schema.Struct({
	dose: Dose,
	iced: Schema.Boolean, dripper: preference, flavor: preference
});

const storageKey = 'coffee-atlas.brew-defaults.v1';
const storedPreferences = Schema.fromJsonString(preferences);

export const loadPreferences = Effect.gen(function* () {
	const raw = yield* Effect.try({
		try: () => localStorage.getItem(storageKey),
		catch: () => ({ _tag: 'StorageReadError' } as const)
	});
	if (raw === null) return undefined;
	return yield* Schema.decodeUnknownEffect(storedPreferences)(raw);
});

export function savePreferences(value: typeof preferences.Type) {
	return Effect.gen(function* () {
		const encoded = yield* Schema.encodeEffect(storedPreferences)(value);
		yield* Effect.try({
			try: () => localStorage.setItem(storageKey, encoded),
			catch: () => ({ _tag: 'StorageWriteError' } as const)
		});
	});
}
