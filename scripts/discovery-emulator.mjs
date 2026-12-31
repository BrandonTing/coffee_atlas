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

function answer(id, textContains, explanation, claims = {}, notes = rationale) {
	return {
		id, match: { textContains },
		reply: [{ type: 'text', text: JSON.stringify({ explanation, claims: { ...unknownClaims, ...claims }, rationale: notes }) }]
	};
}

export async function startEmulator() {
	const rules = [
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
		answer('first', 'SL34，包裝寫 honey and black tea', '標示有 honey and black tea。', labelClaims)
	];
	const emulator = await createEmulator({
		service: 'ai', hostname: '127.0.0.1', port: 0, seed: { ai: { rules } }
	});
	return {
		origin: 'http://127.0.0.1:' + new URL(emulator.url).port,
		close: () => emulator.close()
	};
}
