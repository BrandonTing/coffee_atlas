import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Effect } from 'effect';
import { openAIProvider } from '../src/lib/server/openai.ts';
import { startEmulator } from '../scripts/discovery-emulator.mjs';

const emulator = await startEmulator();
after(() => emulator.close());
const config = { OPENAI_MODEL: 'gpt-x', DISCOVER_EMULATOR: emulator.origin };
const provider = openAIProvider(config);

test('the second answer depends on both the original label and the first reply', async () => {
	const message = 'SL34，包裝寫 honey and black tea';
	const first = await Effect.runPromise(provider.explainBean(message));
	assert.equal(first.provenance, 'ai-hypothesis');
	assert.equal(first.explanation, '標示有 honey and black tea。');
	assert.deepEqual(first.claims, [
		{ field: 'variety', source: 'user', value: 'SL34' },
		{ field: 'descriptors', source: 'label', value: 'honey and black tea' }
	]);
	assert.match(first.rationale.processing, /不能推斷/);
	const next = await Effect.runPromise(provider.explainBean('我偏好柑橘，怎麼喝？', [
		{ message, explanation: first.explanation }
	]));
	assert.equal(next.explanation, '先探索 SL34 的蜂蜜甜感與紅茶香，再留意柑橘酸質。');
});

test('malformed output is rejected without leaking the response', async () => {
	assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('malformed'))),
		{ _tag: 'InvalidAIResponse' });
});

test('rate limiting is retryable and hides provider details', async () => {
	assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('limited'))),
		{ _tag: 'RateLimited' });
});

test('a delayed response fails at the configured deadline', async () => {
	const impatient = openAIProvider(config, 100);
	assert.deepEqual(await Effect.runPromise(Effect.flip(impatient.explainBean('slow'))),
		{ _tag: 'TimedOut' });
});

test('missing or invalid credentials are reported without exposing secrets', async () => {
	for (const OPENAI_API_KEY of [undefined, '']) {
		const missing = openAIProvider({ OPENAI_API_KEY, OPENAI_MODEL: 'gpt-x' });
		assert.deepEqual(await Effect.runPromise(Effect.flip(missing.explainBean('SL34'))),
			{ _tag: 'ProviderNotConfigured' });
	}
	assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('unauthorized'))),
		{ _tag: 'ProviderNotConfigured' });
});

test('emulation fails locally with a missing, invalid or offline endpoint even with credentials', async (t) => {
	const requests = [];
	t.mock.method(globalThis, 'fetch', async (url) => {
		requests.push(String(url));
		throw Error('offline');
	});
	for (const DISCOVER_EMULATOR of [undefined, '', 'https://example.org', 'http://127.0.0.1:1']) {
		const offline = openAIProvider({ ...config, DISCOVER_EMULATOR, OPENAI_API_KEY: 'unused' });
		await Effect.runPromise(Effect.flip(offline.explainBean('SL34')));
	}
	assert.deepEqual(requests, ['http://127.0.0.1:1/v1/responses']);
});

test('an invented farm fails validation even when the SDK accepts the shape', async () => {
	const result = provider.explainBean('只有品種 SL34，沒有莊園資料');
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});
