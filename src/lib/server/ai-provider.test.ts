import assert from 'node:assert/strict';
import test from 'node:test';
import { Effect } from 'effect';
import { AIProvider, inMemoryProvider } from './ai-provider.ts';

const explain = Effect.gen(function* () {
	const provider = yield* AIProvider;
	return yield* provider.explainBean('Washed coffee');
});

test('returns a validated AI hypothesis for a bean description', async () => {
	const result = await Effect.runPromise(
		Effect.provideService(explain, AIProvider, inMemoryProvider())
	);
	assert.deepEqual(result, {
		explanation: 'A washed coffee may have a clean finish.',
		provenance: 'ai-hypothesis'
	});
});

test('rejects malformed output without exposing provider data', async () => {
	const stub = inMemoryProvider({ response: { explanation: 42, provenance: 'user' } });
	const error = await Effect.runPromise(
		Effect.flip(Effect.provideService(explain, AIProvider, stub))
	);
	assert.deepEqual(error, { _tag: 'InvalidAIResponse' });
});

test('distinguishes provider unavailability from malformed output', async () => {
	const stub = inMemoryProvider({ unavailable: true });
	const error = await Effect.runPromise(
		Effect.flip(Effect.provideService(explain, AIProvider, stub))
	);
	assert.deepEqual(error, { _tag: 'AIProviderUnavailable' });
});

test('rejects a blank explanation even with valid provenance', async () => {
	const provider = inMemoryProvider({
		response: { explanation: '   ', provenance: 'ai-hypothesis' }
	});
	assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('SL34'))), {
		_tag: 'InvalidAIResponse'
	});
});
