import { Schema } from 'effect';
import { Dose } from './recipe.ts';

const preference = Schema.String.check(Schema.isMaxLength(120));
export const preferences = Schema.Struct({
	dose: Dose,
	iced: Schema.Boolean, dripper: preference, flavor: preference
});

export const readDefaults = Schema.decodeUnknownSync(Schema.fromJsonString(preferences));
