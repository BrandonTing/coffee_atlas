import { apply } from 'alchemy/Apply';
import { AlchemyContext } from 'alchemy/AlchemyContext';
import { Stage } from 'alchemy';
import * as Plan from 'alchemy/Plan';
import * as Effect from 'effect/Effect';
import * as FetchHttpClient from 'effect/http/FetchHttpClient';
import { layer } from '@effect/platform-node/NodeServices';
import { resolve } from 'node:path';
import { stack } from './stack.mjs';
import { verifyAccess } from './access.mjs';
import { preview } from './preview.mjs';

const {
	CLOUDFLARE_ACCOUNT_ID: account,
	CLOUDFLARE_API_TOKEN: token,
	ATLAS_ACCESS_EMAIL: owner
} = process.env;
const [action, mode = 'deterministic'] = process.argv.slice(2);
if (
	!['plan', 'apply', 'destroy', 'verify'].includes(action) ||
	!['dummy', 'deterministic'].includes(mode) ||
	!token ||
	!/^[a-f0-9]{32}$/i.test(account) ||
	!owner
)
	throw Error('Check action and credentials');
const api = async (path) => {
	const response = await fetch(
		'https://api.cloudflare.com/client/v4/accounts/' + account + '/' + path,
		{
			headers: { Authorization: 'Bearer ' + token },
			redirect: 'error',
			signal: AbortSignal.timeout(15000)
		}
	);
	const data = await response.json();
	if (!data.success || data.result_info?.total_pages > 1)
		throw Error('Cloudflare inventory unavailable or incomplete');
	return data.result;
};
const { name, database } = preview('15');
async function inventory() {
	const workers = await api('workers/scripts');
	const dbs = await api('d1/database');
	if (workers.some((w) => w.id !== name) || dbs.some((db) => db.name !== database))
		throw Error('Unexpected resources in disposable account');
	console.log('Worker and D1 counts', workers.length, dbs.length);
	return [workers.length, dbs.length];
}
const before = await inventory();
if (action !== 'destroy') {
	const apps = await api('access/apps');
	if (apps.length !== 1) throw Error('Check Access applications');
	verifyAccess(apps, await api('access/apps/' + apps[0].id + '/policies'), owner);
}
process.env.ATLAS_ALCHEMY = '1';
process.env.CI = 'true';
if (action !== 'verify')
	await Effect.runPromise(
		Effect.gen(function* () {
			const compiled = yield* stack(mode, true);
			const plan = yield* (
				action === 'destroy'
					? Plan.destroy({ name: compiled.name, stage: compiled.stage })
					: Plan.make(compiled)
			).pipe(Effect.provide(compiled.services));
			for (const row of Plan.describePlan(plan).resources) {
				console.log(row.fqn, row.action, row.providerMode);
				const i = ['Site', 'Fixture'].indexOf(row.fqn);
				if (
					row.providerMode !== 'live' ||
					i < 0 ||
					(action === 'destroy'
						? row.action !== 'delete'
						: !['noop', 'create', 'update'].includes(row.action)) ||
					(row.action === 'create' && before[i])
				)
					throw Error('Unexpected resource operation');
			}
			if (action !== 'plan') yield* apply(plan).pipe(Effect.provide(compiled.services));
		}).pipe(
			Effect.provideService(AlchemyContext, {
				dev: false,
				adopt: false,
				dotAlchemy: resolve('.alchemy/spike15')
			}),
			Effect.provideService(Stage, 'pr15'),
			Effect.provide(FetchHttpClient.layer),
			Effect.provide(layer),
			Effect.scoped
		)
	);
const after = await inventory();
if (action === 'destroy' && after.some(Boolean)) throw Error('Incomplete teardown');
if (action === 'apply' || action === 'verify') {
	if (after.some((count) => count !== 1)) throw Error('Missing preview resources');
	const base = 'workers/scripts/' + name;
	const routes = await api(base + '/subdomain');
	if (!routes.enabled || routes.previews_enabled) throw Error('Unexpected routing');
	const { subdomain } = await api('workers/subdomain');
	const host = name + '.' + subdomain + '.workers.dev';
	const { deployments } = await api(base + '/deployments');
	const [active] = deployments[0].versions;
	if (active.percentage !== 100) throw Error('Split deployment');
	const version = await api(base + '/versions/' + active.version_id);
	const bindings = version.resources.bindings;
	const [db] = await api('d1/database');
	if (
		!bindings.some((b) => b.name === 'DB' && b.id === db.uuid) ||
		!bindings.some((b) => b.name === 'SPIKE_MODE' && b.text === mode) ||
		!bindings.some((b) => b.name === 'ASSETS' && b.type === 'assets')
	) {
		throw Error('Active version bindings differ from requested preview');
	}
	for (const path of ['/', '/__fixture', '/favicon.ico']) {
		const response = await fetch('https://' + host + path, {
			redirect: 'manual',
			signal: AbortSignal.timeout(10000)
		});
		const location = response.headers.get('location');
		if (
			response.status !== 302 ||
			!location ||
			!new URL(location).hostname.endsWith('.cloudflareaccess.com')
		)
			throw Error('Expected anonymous request to redirect to Access');
	}
	console.log('Verified deployed bindings and anonymous Access redirects');
}
