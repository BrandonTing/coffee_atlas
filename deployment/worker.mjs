import { migrate } from './local-db.mjs';
import { buildInChild } from '@alchemy.run/frontend-frameworks/sveltekit/source';
import { layer } from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { site } from './site.mjs';

const {
	values,
	positionals: [command]
} = parseArgs({
	allowPositionals: true,
	options: {
		ip: { type: 'string', default: '127.0.0.1' },
		port: { type: 'string', default: '8787' }
	}
});
const compatibility = {
	compatibilityDate: site.compatibility.date,
	compatibilityFlags: site.compatibility.flags
};
const { serverModules, clientDirectory } = await Effect.runPromise(
	buildInChild({ rootDir: process.cwd(), ...compatibility }).pipe(Effect.provide(layer))
);
if (!serverModules?.length || !clientDirectory) throw Error('Missing Worker or static assets');
if (command !== 'build') {
	const emulator = command === 'test' ? await (await import('../scripts/discovery-emulator.mjs')).startEmulator() : undefined;
	const worker = new Miniflare(
		convertV4MiniflareOptions({
			...compatibility,
			host: values.ip,
			d1Databases: ['DB'], d1Persist: command === 'preview' ? '.wrangler/preview' : false,
			bindings: emulator ? { DISCOVER_EMULATOR: emulator.origin, OPENAI_MODEL: 'gpt-x' } : {},
			port: command === 'check' ? 0 : Number(values.port),
			modules: serverModules.map((file) => ({
				type: 'ESModule',
				path: resolve('dist', file.name),
				contents: file.content
			})),
			assets: {
				binding: 'ASSETS',
				routerConfig: { has_user_worker: true },
				directory: resolve(clientDirectory)
			}
		})
	);
	await migrate(await worker.getD1Database('DB'));
	if (command === 'check') {
		try {
			const response = await worker.dispatchFetch('http://localhost/');
			if (!response.ok || !(await response.text()).includes('<title>Coffee Atlas</title>'))
				throw Error('Worker failed to render the home page');
		} finally {
			await worker.dispose();
		}
	} else {
		console.log('Ready on ' + (await worker.ready));
		if (emulator) console.log('Emulate port ' + new URL(emulator.origin).port);
		for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => Promise.all([worker.dispose(), emulator?.close()]));
	}
}
