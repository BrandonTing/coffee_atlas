import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

interface Fixture {
	DB: { prepare(sql: string): { run(): Promise<unknown>; first(column: string): Promise<number> } };
	SPIKE_DUMMY: string;
	SPIKE_MODE?: string;
}

export const POST: RequestHandler = async ({ platform }) => {
	const env = (platform as { env?: Fixture } | undefined)?.env;
	if (!env?.DB || !env.SPIKE_DUMMY) error(404);
	await env.DB.prepare(
		'CREATE TABLE IF NOT EXISTS probe (id INTEGER PRIMARY KEY, n INTEGER)'
	).run();
	const count = await env.DB.prepare(
		'INSERT INTO probe VALUES (1,1) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n'
	).first('n');
	return json(
		{ count, configured: true, mode: env.SPIKE_MODE === 'dummy' ? 'dummy' : 'deterministic' },
		{ headers: { 'cache-control': 'no-store' } }
	);
};
