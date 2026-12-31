import assert from 'node:assert/strict';
import test from 'node:test';
import { Effect } from 'effect';
import { AIProvider, inMemoryProvider } from './ai-provider.ts';

const explain = Effect.gen(function* () {
	const provider = yield* AIProvider;
	return yield* provider.explainBean('Washed coffee');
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
		response: { ...partialBean, claims: unknownClaims, explanation: '   ' }
	});
	assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('SL34'))), {
		_tag: 'InvalidAIResponse'
	});
});

const unknownClaims = {
	bean: null, roaster: null, country: null, region: null, farm: null,
	variety: null, processing: null, roast: null, descriptors: null
};

const partialBean = {
	explanation: '包裝的風味描述可以作為試喝方向。',
	provenance: 'ai-hypothesis',
	claims: {
		...unknownClaims,
		variety: { source: 'user', value: 'SL34' },
		descriptors: { source: 'label', value: 'honey and black tea' }
	},
	rationale: {
		origin: '不能從品種推斷產區。',
		variety: '品種只是影響風味的因素之一。',
		processing: 'honey 是風味描述，不能據此認定是蜜處理。',
		roast: '缺少焙度資訊。',
		brewing: '可以在降溫時留意茶香是否更明顯。'
	}
};

test('keeps quoted label words and user statements separate from AI reasoning', async () => {
	const provider = inMemoryProvider({ response: partialBean });
	const result = await Effect.runPromise(provider.explainBean('SL34，包裝寫 honey and black tea'));
	assert.deepEqual(result, partialBean);
});

test('rejects a label claim supported only by earlier AI speculation', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: { ...unknownClaims, processing: { source: 'label', value: '蜜處理' } }
	} });
	const result = provider.explainBean('包裝有寫處理法嗎？', [
		{ message: 'honey and black tea', explanation: '可能是蜜處理' }
	]);
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});

test('requires an explicit null for an unknown field', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: { ...partialBean.claims, roast: undefined }
	} });
	const result = provider.explainBean('SL34，包裝寫 honey and black tea');
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});

test('a tasting descriptor alone cannot establish the processing method', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: {
			...unknownClaims,
			processing: { source: 'label', value: 'honey' }
		}
	} });
	const result = provider.explainBean('SL34，包裝寫 honey and black tea');
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});

test('the same wording can be reported separately for processing and tasting', async () => {
	const response = {
		...partialBean,
		claims: {
			...unknownClaims,
			descriptors: { source: 'label', value: 'honey' },
			processing: { source: 'label', value: 'honey' }
		}
	};
	const result = inMemoryProvider({ response }).explainBean('包裝寫 process: honey, notes: honey');
	assert.deepEqual(await Effect.runPromise(result), response);
});

test('a guess in the same message as a label reference is not a label claim', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: { ...unknownClaims, country: { source: 'label', value: '肯亞' } }
	} });
	const result = provider.explainBean('我猜是肯亞，包裝沒寫產地');
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});
