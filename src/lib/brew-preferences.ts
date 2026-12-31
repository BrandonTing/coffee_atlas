import { Schema } from 'effect';

const preference = Schema.String.check(Schema.isMaxLength(120));
export const preferences = Schema.Struct({
	dose: Schema.Number.check(Schema.isBetween({ minimum: 1, maximum: 100 })),
	iced: Schema.Boolean, dripper: preference, flavor: preference
});

export const readDefaults = Schema.decodeUnknownSync(Schema.fromJsonString(preferences));
