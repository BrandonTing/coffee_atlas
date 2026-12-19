import test from 'node:test';
import assert from 'node:assert/strict';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { tmpdir } from 'node:os';
import { buildInChild } from '@alchemy.run/frontend-frameworks/sveltekit/source';
import { layer } from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { preview } from './preview.mjs';

process.env.ATLAS_ALCHEMY = '1';
const { compatibility } = preview('15');
const { serverModules, clientDirectory } = await Effect.runPromise(
	buildInChild({
		rootDir: process.cwd(),
		compatibilityDate: compatibility.date,
		compatibilityFlags: compatibility.flags
	}).pipe(Effect.provide(layer))
);
const dummy = 'dummy-only-15';
test('Alchemy SSR, assets and private D1 isolation', async (t) => {
	assert.equal(serverModules[0].name, 'server/index.js');
	const persist = await mkdtemp(resolve(tmpdir(), 'atlas-d1-'));
	let mf;
	t.after(async () => {
		try {
			await mf?.dispose();
		} finally {
			await rm(persist, { recursive: true, force: true });
		}
	});
	const options = (id, mode) =>
		convertV4MiniflareOptions({
			modules: serverModules.map((file) => ({
				type: 'ESModule',
				path: resolve('dist', file.name),
				contents: file.content
			})),
			compatibilityDate: compatibility.date,
			compatibilityFlags: compatibility.flags,
			assets: {
				binding: 'ASSETS',
				routerConfig: { has_user_worker: true },
				directory: resolve(clientDirectory)
			},
			d1Persist: persist,
			d1Databases: { DB: preview(id).database },
			bindings: { SPIKE_DUMMY: dummy, ...(mode ? { SPIKE_MODE: mode } : {}) }
		});
	mf = new Miniflare(options('15'));
	const get = (path) => mf.dispatchFetch(new URL(path, 'http://localhost/'));
	const home = await get('/');
	const html = await home.text();
	assert.match(html, /<title>Coffee Atlas<\/title>/);
	assert.ok(!html.includes(dummy));
	const css = html.match(/href="([^"]+\.[\w-]+\.css)"/)?.[1];
	assert.ok(css);
	const style = await get(css);
	assert.match(style.headers.get('content-type'), /text\/css/);
	assert.ok(!(await style.text()).includes(dummy));
	const probe = async () => {
		const res = await mf.dispatchFetch('http://localhost/fixture', {
			method: 'POST',
			headers: { origin: 'http://localhost', 'content-type': 'application/json' }
		});
		assert.equal(res.status, 200);
		return res.json();
	};
	assert.deepEqual(await probe(), { count: 1, mode: 'deterministic', configured: true });
	await mf.setOptions(options('16'));
	assert.equal((await probe()).count, 1);
	await mf.setOptions(options('15', 'dummy'));
	assert.deepEqual(await probe(), { count: 2, mode: 'dummy', configured: true });
	await mf.setOptions(options('15'));
	assert.deepEqual(await probe(), { count: 3, mode: 'deterministic', configured: true });
});
