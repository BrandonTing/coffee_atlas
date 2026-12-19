import assert from 'node:assert/strict';
import { createEmulator } from 'emulate';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const rules = [
	{
		id: 'valid',
		match: { textContains: 'valid' },
		reply: [{ type: 'text', text: '{"explanation":"Clean finish possible."}' }]
	},
	{
		id: 'bad',
		match: { textContains: 'malformed' },
		reply: [{ type: 'text', text: '{"explanation":42}' }]
	},
	{
		id: 'limit',
		match: { textContains: 'limited' },
		error: { status: 429, message: 'Rate limited' }
	},
	{
		id: 'slow',
		match: { textContains: 'slow' },
		timing: { ttftMs: 800 },
		reply: [{ type: 'text', text: '{}' }]
	}
];
const emulator = await createEmulator({
	service: 'ai',
	hostname: '127.0.0.1',
	port: 0,
	seed: { ai: { rules } }
});
try {
	const endpoint = new URL('/v1/responses', emulator.url);
	endpoint.hostname = '127.0.0.1';
	const openai = createOpenAI({
		baseURL: endpoint.origin + '/v1',
		apiKey: 'dummy',
		fetch(url, init) {
			assert.equal(String(url), endpoint.href);
			return fetch(url, { ...init, redirect: 'error' });
		}
	});
	const ask = async (prompt, timeout = 3000) =>
		(
			await generateText({
				model: openai.responses('gpt-x'),
				prompt,
				maxRetries: 0,
				abortSignal: AbortSignal.timeout(timeout),
				output: Output.object({ schema: z.object({ explanation: z.string() }) })
			})
		).output;
	for (let i = 0; i < 2; i++)
		assert.deepEqual(await ask('valid'), { explanation: 'Clean finish possible.' });
	await assert.rejects(ask('malformed'), { name: 'AI_NoObjectGeneratedError' });
	await assert.rejects(ask('limited'), { statusCode: 429 });
	await assert.rejects(ask('slow', 100), { name: 'TimeoutError' });
} finally {
	await emulator.close();
}
