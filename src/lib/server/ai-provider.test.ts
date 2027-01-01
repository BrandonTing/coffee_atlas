import { readFileSync } from 'node:fs';
import type { Plan } from '../recipe.ts';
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
	overrides: [],
	recipe: null,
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

test('keeps prior user evidence but drops a claim found only in AI speculation', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean,
		claims: { ...partialBean.claims, processing: { source: 'label', value: '蜜處理' } }
	} });
	const result = provider.explainBean('包裝有寫處理法嗎？', [
		{ message: 'SL34，包裝寫 honey and black tea', explanation: '可能是蜜處理' }
	]);
	assert.deepEqual(await Effect.runPromise(result), partialBean);
});

test('requires an explicit null for an unknown field', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: { ...partialBean.claims, roast: undefined }
	} });
	const result = provider.explainBean('SL34，包裝寫 honey and black tea');
	assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
});

test('accepts verbatim label text without requiring a particular language or word order', async () => {
	const provider = inMemoryProvider({ response: partialBean });
	const result = await Effect.runPromise(provider.explainBean('SL34、honey and black tea と袋に書いてある'));
	assert.deepEqual(result, partialBean);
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

test('keeps an explicit user statement without requiring packaging evidence', async () => {
	const response = {
		...partialBean,
		claims: { ...unknownClaims, country: { source: 'user', value: '肯亞' } }
	};
	const provider = inMemoryProvider({ response });
	assert.deepEqual(await Effect.runPromise(provider.explainBean('這包是肯亞豆')), response);
});

const stage = { range: 70, level: 'B', agitation: '輕柔繞圈' } as const;
const proposal = {
	dose: 15, water: 240, ice: 0, temperature: 92, grind: '中細', bloomSeconds: 35,
	stages: [{ ...stage, target: 45 }, { ...stage, target: 140 }, { ...stage, target: 240 }],
	minSeconds: 150, maxSeconds: 190, reason: '先從均衡的粉水比探索茶香。'
};

test('a proposed recipe carries cumulative hot-water targets and a reason', async () => {
	const provider = inMemoryProvider({ response: { ...partialBean, recipe: proposal } });
	const answer = await Effect.runPromise(provider.explainBean('SL34，包裝寫 honey and black tea'));
	assert.deepEqual(answer.recipe, proposal);
});

test('rejects impossible settings and inconsistent cumulative pours', async () => {
	for (const invalid of [
		{ temperature: 120 }, { dose: 0 }, { ice: -10 }, { minSeconds: 250 },
		{ dose: Infinity }, { water: 0 }, { bloomSeconds: 181 }, { minSeconds: 35 },
		{ maxSeconds: 1201 }, { grind: '  ' }, { reason: '  ' },
		{ stages: [{ ...stage, target: 45, agitation: ' ' }, proposal.stages[2]] },
		{ stages: Array.from({ length: 11 }, (_, i) => ({ ...stage, target: 230 + i })) },
		{ water: 180, ice: 60 }, { stages: [{ ...stage, target: 240 }] },
		{ stages: [proposal.stages[0], proposal.stages[0], proposal.stages[2]] }
	]) {
		const provider = inMemoryProvider({ response: { ...partialBean, recipe: { ...proposal, ...invalid } } });
		assert.deepEqual(await Effect.runPromise(Effect.flip(provider.explainBean('SL34'))),
			{ _tag: 'InvalidAIResponse' });
	}
});

test('a revision cannot drop an edited dose or return an empty plan', async () => {
	const brewing = {
		previous: proposal, current: { ...proposal, dose: 18 }, revise: true, fixed: { fields: ['dose'] as const, stages: [] },
		preferences: { dose: 15, iced: false, dripper: '', flavor: '' }
	};
	for (const recipe of [proposal, null]) {
		const provider = inMemoryProvider({ response: { ...partialBean, recipe } });
		const result = provider.explainBean('請調整配方', [], brewing);
		assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
	}
});

test('only the latest instruction can replace a specific edited parameter', async () => {
	const accepted = { ...proposal, dose: 18 };
	const context = {
		previous: accepted, current: accepted, revise: false,
		fixed: { fields: ['dose', 'temperature'] as const, stages: [] },
		preferences: { dose: 15, iced: false, dripper: '', flavor: '' }
	};
	const quote = '改用 20 g';
	const response = {
		...partialBean, recipe: { ...accepted, dose: 20 },
		overrides: [{ field: 'dose', stage: null, quote }]
	};
	const provider = inMemoryProvider({ response });
	const updated = await Effect.runPromise(provider.explainBean(quote, [], context));
	assert.equal(updated.recipe?.dose, 20);
	for (const result of [
		provider.explainBean('改成冰沖', [{ message: quote, explanation: '好' }], context),
		provider.explainBean(quote, [], { ...context, revise: true }),
		inMemoryProvider({ response: { ...response, overrides: [] } }).explainBean(quote, [], context),
		inMemoryProvider({ response: { ...response, recipe: { ...response.recipe, temperature: 95 } } })
			.explainBean(quote, [], context)
	]) {
		assert.deepEqual(await Effect.runPromise(Effect.flip(result)), { _tag: 'InvalidAIResponse' });
	}
});

test('a pour may move, but its protected fields must stay together and out of the bloom', async () => {
	const current = { ...proposal, stages: [proposal.stages[0], { ...stage, target: 150 }, proposal.stages[2]] };
	const context = {
		previous: proposal, current, revise: true,
		fixed: { fields: [], stages: [[], ['target', 'agitation'] as const] },
		preferences: { dose: 15, iced: false, dripper: '', flavor: '' }
	};
	const revise = (stages: Plan['stages']) =>
		inMemoryProvider({ response: { ...partialBean, recipe: { ...proposal, stages } } })
			.explainBean('調整配方', [], context);
	const [bloom, target, last] = current.stages;
	const extra = { ...stage, target: 100 };
	const answer = await Effect.runPromise(revise([bloom, extra, target, last]));
	assert.equal(answer.recipe?.stages[2].target, 150);
	for (const stages of [[target, last], [bloom, extra, last],
		[bloom, extra, { ...target, agitation: '輕晃' }, last]]) {
		assert.deepEqual(await Effect.runPromise(Effect.flip(revise(stages))), { _tag: 'InvalidAIResponse' });
	}
});

test('chat can set the pour count and later reopen it without losing the edited range', async () => {
	const context = {
		current: proposal, previous: proposal, revise: false,
		fixed: { fields: [], stages: [[], [], ['range'] as const] },
		preferences: { dose: 15, iced: false, dripper: '', flavor: '' }
	};
	const request = (quote: string, field: string, recipe: typeof proposal) =>
		inMemoryProvider({ response: { ...partialBean, recipe, overrides: [{ field, stage: null, quote }] } });
	const count = '我想分兩段主注水';
	const first = await Effect.runPromise(request(count, 'pours', proposal).explainBean(count, [], context));
	assert.deepEqual(first.fixed, { fields: ['pours'], stages: [[], [], ['range']] });
	const rearrange = '重新幫我安排注水方式';
	const shorter = { ...proposal, stages: [proposal.stages[0], proposal.stages[2]] };
	const next = await Effect.runPromise(request(rearrange, 'restructure', shorter).explainBean(rearrange, [], {
		...context, fixed: first.fixed!
	}));
	assert.deepEqual(next.fixed, { fields: [], stages: [[], ['range']] });
});

test('photo readings stay unconfirmed and only carry forward for the same field', async () => {
	const country = { source: 'photo', value: 'Kenya' };
	const provider = inMemoryProvider({ response: {
		...partialBean, recipe: proposal, claims: { ...partialBean.claims, country }
	} });
	const photo = new File([readFileSync(new URL('../../../tests/fixtures/kenya.png', import.meta.url))], 'bag.png', { type: 'image/png' });
	const first = await Effect.runPromise(provider.explainBean('', [], undefined, { photo, explainOnly: true }));
	assert.deepEqual(first.claims.country, country);
	assert.equal(first.claims.variety, null);
	assert.equal(first.recipe, null);
	const follow = (field: 'country' | 'farm') => Effect.runPromise(provider.explainBean('還有呢？', [
		{ message: '', explanation: first.explanation, readings: [{ field, value: 'Kenya' }] }
	]));
	assert.deepEqual((await follow('country')).claims.country, country);
	assert.equal((await follow('farm')).claims.country, null);
});

test('a second photo only adds new readings, even when the answer repeats earlier claims', async () => {
	const provider = inMemoryProvider({ response: {
		...partialBean, claims: { ...partialBean.claims,
			country: { source: 'photo', value: 'Kenya' }, roast: { source: 'photo', value: 'Light' }
		}
	} });
	const photo = new File(['mock'], 'roast.png', { type: 'image/png' });
	const answer = await Effect.runPromise(provider.explainBean('', [
		{ message: '', explanation: '肯亞。', readings: [{ field: 'country', value: 'Kenya' }] }
	], undefined, { photo }));
	assert.equal(answer.claims.country?.value, 'Kenya');
	assert.deepEqual(answer.readings, [{ field: 'roast', value: 'Light' }]);
});
