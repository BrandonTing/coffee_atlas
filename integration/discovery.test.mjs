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
	assert.equal(first.recipe.dose, 15);
	assert.deepEqual(first.recipe.stages.map(stage => stage.target), [45, 140, 240]);
	assert.equal(first.provenance, 'ai-hypothesis');
	assert.equal(first.explanation, '標示有 honey and black tea。');
	assert.deepEqual(first.claims, {
		bean: null, roaster: null, country: null, region: null, farm: null, processing: null, roast: null,
		variety: { source: 'user', value: 'SL34' },
		descriptors: { source: 'label', value: 'honey and black tea' }
	});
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

test('an invented farm becomes unknown while the quoted variety and reply survive', async () => {
	const result = await Effect.runPromise(provider.explainBean('只有品種 SL34，沒有莊園資料'));
	assert.equal(result.claims.farm, null);
	assert.deepEqual(result.claims.variety, { source: 'user', value: 'SL34' });
	assert.equal(result.explanation, '資料不足。');
});

test('Responses API requests strict structured output with explicit nullable bean fields', async (t) => {
	const send = globalThis.fetch;
	let format;
	t.mock.method(globalThis, 'fetch', (url, init) => {
		format = JSON.parse(init.body).text.format;
		return send(url, init);
	});
	await Effect.runPromise(provider.explainBean('SL34，包裝寫 honey and black tea'));
	assert.equal(format.type, 'json_schema');
	assert.equal(format.strict, true);
	const claims = format.schema.properties.claims;
	assert.equal(claims.type, 'object');
	assert.deepEqual(claims.required.toSorted(), [
		'bean', 'country', 'descriptors', 'farm', 'processing', 'region', 'roast', 'roaster', 'variety'
	]);
	for (const field of Object.values(claims.properties)) {
		assert.ok(field.anyOf.some((choice) => choice.type === 'null'));
	}
	function checkObjects(schema) {
		if (schema.type === 'object') {
			assert.equal(schema.additionalProperties, false);
			assert.deepEqual(schema.required.toSorted(), Object.keys(schema.properties).sort());
			Object.values(schema.properties).forEach(checkObjects);
		}
		if (schema.items) checkObjects(schema.items);
		schema.anyOf?.forEach(checkObjects);
	}
	checkObjects(format.schema);
});

test('the adapter sends the selected plan, edits and brewing preferences together', async (t) => {
	const { recipe } = await Effect.runPromise(provider.explainBean('SL34，包裝寫 honey and black tea'));
	const brewing = {
		previous: recipe, current: { ...recipe, dose: 18 }, revise: true, fixed: { fields: ['dose'], stages: [] },
		preferences: { dose: 15, iced: false, dripper: 'V60', flavor: '茶香' }
	};
	const send = globalThis.fetch;
	let body;
	t.mock.method(globalThis, 'fetch', (url, init) => {
		body = JSON.parse(init.body);
		return send(url, init);
	});
	const next = await Effect.runPromise(provider.explainBean('請依照我的修改重新調整配方。', [], brewing));
	const prompt = JSON.parse(body.input.find(item => item.role === 'user').content[0].text);
	assert.deepEqual(prompt.brewing, brewing);
	assert.equal(prompt.equipment.closure, 6);
	assert.equal(next.recipe.dose, 18);
	assert.match(next.recipe.reason, /288/);
});

test('photo-only discovery sends a real image part and follows up with readings only', async (t) => {
	const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
	const photo = new File([bytes], 'private-name.png', { type: 'image/png' });
	const send = globalThis.fetch;
	const requests = [];
	t.mock.method(globalThis, 'fetch', (url, init) => {
		requests.push(JSON.parse(init.body));
		return send(url, init);
	});
	const first = await Effect.runPromise(provider.explainBean('', [], undefined, { photo }));
	const parts = requests[0].input.find(item => item.role === 'user').content;
	assert.equal(parts.find(part => part.type === 'input_image')?.image_url, 'data:image/png;base64,' + bytes.toString('base64'));
	assert.equal(requests[0].store, false);
	assert.ok(!JSON.stringify(requests[0]).includes(photo.name));
	assert.deepEqual(first.claims.country, { source: 'photo', value: 'Kenya' });
	assert.equal(first.recipe.dose, 15);
	const follow = await Effect.runPromise(provider.explainBean('產地呢？', [{
		message: '', explanation: first.explanation, readings: [{ field: 'country', value: 'Kenya' }]
	}]));
	assert.equal(follow.claims.country.source, 'photo');
	assert.ok(!JSON.stringify(requests[1]).includes('input_image'));
});

test('invalid or oversized photos fail before any provider request', async (t) => {
	const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected request'); });
	for (const photo of [
		new File(['not a photo'], 'label.jpg', { type: 'image/jpeg' }),
		new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })
	]) {
		const error = await Effect.runPromise(Effect.flip(provider.explainBean('', [], undefined, { photo })));
		assert.equal(error._tag, 'InvalidPhoto');
	}
	assert.equal(fetch.mock.callCount(), 0);
});
