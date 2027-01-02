import { Effect, Layer } from 'effect';
import { ConversationHistory, d1History } from './history.ts';

let local: Promise<App.Platform['env']['DB']> | undefined;

function developmentBinding() {
	// Share the emulator across requests, but allow a later request to retry failed startup.
	local ??= import('../../../deployment/local-db.mjs')
		.then(async ({ localDatabase }) => (await localDatabase('.wrangler/development')).db)
		.catch(cause => {
			local = undefined;
			throw cause;
		});
	return local;
}

type BindingFailure = { readonly _tag: 'MissingD1Binding' } | { readonly _tag: 'LocalD1Unavailable' };

function binding(platform?: App.Platform): Effect.Effect<App.Platform['env']['DB'], BindingFailure> {
	if (platform?.env.DB) return Effect.succeed(platform.env.DB);
	if (import.meta.env?.DEV) {
		return Effect.tryPromise({
			try: developmentBinding,
			catch: () => ({ _tag: 'LocalD1Unavailable' } as const)
		});
	}
	return Effect.fail({ _tag: 'MissingD1Binding' } as const);
}

export function historyLayer(platform?: App.Platform) {
	return Layer.effect(ConversationHistory, binding(platform).pipe(Effect.map(d1History)));
}
