import { historyStore } from './history.ts';

let local: Promise<App.Platform['env']['DB']> | undefined;

export async function database(platform?: App.Platform) {
	if (platform?.env.DB) return historyStore(platform.env.DB);
	if (import.meta.env.DEV) {
		local ??= import('../../../deployment/local-db.mjs').then(async ({ localDatabase }) =>
			(await localDatabase('.wrangler/development')).db);
		return historyStore(await local);
	}
	throw new Error('Missing D1 binding');
}
