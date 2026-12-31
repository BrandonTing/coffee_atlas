import { createEmulator } from 'emulate';

function answer(id, textContains, explanation) {
	return {
		id, match: { textContains },
		reply: [{ type: 'text', text: JSON.stringify({ explanation }) }]
	};
}

export async function startEmulator() {
	const rules = [
		{ id: 'retry', times: 1, match: { textContains: '水洗豆' }, error: { status: 429, message: 'private provider details' } },
		answer('recovered', '水洗豆', '水洗豆可能喝起來比較清爽。'),
		{ id: 'auth', match: { textContains: 'unauthorized' }, error: { status: 401, message: 'private key' } },
		{ ...answer('slow', 'slow', '延遲'), timing: { ttftMs: 800 } },
		{ id: 'limit', match: { textContains: 'limited' }, error: { status: 429, message: 'private provider details' } },
		answer('bad', 'malformed', 42),
		answer('follow-up', JSON.stringify({
			history: [{ message: 'SL34 · honey and black tea', explanation: '標示有 honey and black tea。' }],
			message: '我偏好柑橘，怎麼喝？'
		}), '先探索 SL34 的蜂蜜甜感與紅茶香，再留意柑橘酸質。'),
		answer('first', 'SL34 · honey and black tea', '標示有 honey and black tea。')
	];
	const emulator = await createEmulator({
		service: 'ai', hostname: '127.0.0.1', port: 0, seed: { ai: { rules } }
	});
	return {
		origin: 'http://127.0.0.1:' + new URL(emulator.url).port,
		close: () => emulator.close()
	};
}
