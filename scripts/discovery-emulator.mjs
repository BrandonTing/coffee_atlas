import { createEmulator } from 'emulate';

const unknownClaims = {
	bean: null, roaster: null, country: null, region: null, farm: null,
	variety: null, processing: null, roast: null, descriptors: null
};

const labelClaims = {
	variety: { source: 'user', value: 'SL34' },
	descriptors: { source: 'label', value: 'honey and black tea' }
};
const rationale = {
	origin: '品種無法單獨證明產區或莊園。',
	variety: 'SL34 是品種名稱，風味也會受到生長環境影響。',
	processing: '不能推斷是蜜處理，honey 在這裡是風味詞。',
	roast: '包裝描述沒有提到焙度。',
	brewing: '先固定粉水比，降溫後再比較甜感與茶香。'
};

const starter = {
	dose: 15, water: 240, ice: 0, temperature: 92, grind: '中細', bloomSeconds: 35,
	minSeconds: 150, maxSeconds: 190,
	stages: [
		{ target: 45, range: 70, level: 'A', agitation: '輕晃濾杯，讓粉層均勻濕潤' },
		{ target: 140, range: 80, level: 'B', agitation: '穩定繞圈' },
		{ target: 240, range: 50, level: 'B', agitation: '小圈慢注' }
	],
	reason: '先以 1:16 和中細研磨探索甜感。後段縮小注水範圍，觀察茶香是否更清晰。'
};

function answer(id, textContains, explanation, claims = {}, notes = rationale, recipe = null, overrides = []) {
	return {
		id, match: { textContains },
		reply: [{ type: 'text', text: JSON.stringify({ explanation, recipe, overrides, claims: { ...unknownClaims, ...claims }, rationale: notes }) }]
	};
}

export async function startEmulator() {
	const revised = {
		...starter, dose: 18, water: 280,
		stages: [...starter.stages.slice(0, 2), { ...starter.stages[2], target: 280 }],
		reason: '等比例為 288 g。粉層更厚，先用 280 g 縮短尾段萃取，觀察澀感。'
	};
	const photoClaims = { country: { source: 'photo', value: 'Kenya' } };
	const unclear = {
		origin: '產地標示不清。', variety: '品種未知。', processing: '處理法未知。',
		roast: '焙度未知。', brewing: '需要更多豆款資訊。'
	};
	const photoNotes = {
		...unclear, origin: 'Kenya 是國名，無法確定莊園。', brewing: '焙度未知，先試常用的粉水比。'
	};
	const rules = [
		answer('unclear', '"message":"這張看得清楚嗎？"}', '標示看不清楚，可以補拍豆名或告訴我焙度嗎？', {}, unclear),
		answer('photo-explanation', '"message":"只要介紹產地，不用配方。"}', '肯亞位於東非。', photoClaims, photoNotes),
		answer('photo', '"hasPhoto":true', '照片上可讀到 Kenya。', photoClaims, photoNotes, starter),
		answer('photo-follow', '"readings":[{"field":"country","value":"Kenya"}]', '照片上的 Kenya 是肯亞。', photoClaims, photoNotes),
		answer('sweetness', '"message":"我想讓甜感更明顯"}', '試著分段注水。', labelClaims, rationale, {
			...starter, stages: [starter.stages[0], { ...starter.stages[1], target: 100 },
				{ ...starter.stages[1], target: 150 }, starter.stages[2]]
		}),
		// Simulate a stale reply trying to undo the most recent dose change.
		answer('stale-dose', '"message":"水溫降低一度"}', '降低水溫。', labelClaims, rationale,
			{ ...revised, temperature: 91 }, [{ field: 'dose', stage: null, quote: '18 g' }]),
		answer('new-dose', '"message":"改用 20 g 沖煮"}', '改為 20 g。', labelClaims, rationale, {
			...revised, dose: 20, water: 200, ice: 100, reason: '改用 20 g，維持冰沖並增加熱水。',
			stages: [...starter.stages.slice(0, 2), { ...starter.stages[2], target: 200 }]
		}, [{ field: 'dose', stage: null, quote: '改用 20 g' }]),
		answer('iced', '"message":"改成冰沖"}', '改為冰沖。', labelClaims, rationale, {
			...revised, water: 180, ice: 100, reason: '保留粉量，以冰快速降溫。',
			stages: [...starter.stages.slice(0, 2), { ...starter.stages[2], target: 180 }]
		}),
		answer('removed-pour', '"stages":[[],["agitation"]]', '保留中心注水。', labelClaims, rationale, {
			...starter, stages: [starter.stages[0], { ...starter.stages[2], range: 70, agitation: '改用中心注水' }],
			reason: '保留中心注水，前段稍微擴大範圍，試著均勻浸濕粉層。'
		}),
		answer('revised', '"message":"請依照我的修改重新調整配方。"}', '已重新調整。', labelClaims, rationale, revised),
		answer('invented-farm', '沒有莊園資料', '資料不足。', {
			variety: labelClaims.variety,
			farm: { source: 'label', value: 'Autumn Ridge' }
		}),
		{ id: 'retry', times: 1, match: { textContains: '水洗豆' }, error: { status: 429, message: 'private provider details' } },
		answer('recovered', '水洗豆', '水洗豆可能喝起來比較清爽。',
			{ processing: { source: 'user', value: '水洗' } },
			{ ...rationale, variety: '品種未知。', processing: '水洗會在乾燥前去除果膠。' }),
		{ id: 'auth', match: { textContains: 'unauthorized' }, error: { status: 401, message: 'private key' } },
		{ ...answer('slow', 'slow', '延遲'), timing: { ttftMs: 800 } },
		{ id: 'limit', match: { textContains: 'limited' }, error: { status: 429, message: 'private provider details' } },
		answer('bad', 'malformed', 42),
		answer('correction', JSON.stringify({
			history: [{ message: 'SL34，包裝寫 honey and black tea', explanation: '標示有 honey and black tea。' }],
			message: '更正，品種是 SL28，焙度是淺焙'
		}), '已依你的描述改為 SL28 和淺焙。', {
			variety: { source: 'user', value: 'SL28' },
			roast: { source: 'user', value: '淺焙' },
			descriptors: labelClaims.descriptors
		}, {
			...rationale,
			variety: 'SL28 的品種資訊可以作為比較的起點。',
			roast: '淺焙可能保留較鮮明的酸質。'
		}),
		answer('after-correction', '更正，品種是 SL28，焙度是淺焙', '更正後的品種是 SL28。', {
			variety: { source: 'user', value: 'SL28' }
		}, { ...rationale, variety: '你提到的是 SL28。', roast: '你提到的是淺焙。' }),
		answer('follow-up', JSON.stringify({
			history: [{ message: 'SL34，包裝寫 honey and black tea', explanation: '標示有 honey and black tea。' }],
			message: '我偏好柑橘，怎麼喝？'
		}), '先探索 SL34 的蜂蜜甜感與紅茶香，再留意柑橘酸質。', labelClaims),
		answer('first', 'SL34，包裝寫 honey and black tea', '標示有 honey and black tea。', labelClaims, rationale, starter)
	];
	const emulator = await createEmulator({
		service: 'ai', hostname: '127.0.0.1', port: 0, seed: { ai: { rules } }
	});
	return {
		origin: 'http://127.0.0.1:' + new URL(emulator.url).port,
		close: () => emulator.close()
	};
}
