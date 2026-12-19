import { defineEnvVars } from '@sveltejs/kit/env';

// Optional until the live adapter is selected. Read only at runtime on the server.
const optionalPrivate = { public: false, static: false, schema: (value: string | undefined) => value };

export const variables = defineEnvVars({
	OPENAI_API_KEY: optionalPrivate,
	OPENAI_MODEL: optionalPrivate
});
