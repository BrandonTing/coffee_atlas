import { applyAlchemyFormat, ALCHEMY_DEFAULT_TABLE, readFlatRecords } from '@alchemy.run/sql/Migrations';
import { layer } from '@effect/platform-node/NodeServices';
import { Effect } from 'effect';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { stageMigrations } from './migrations.mjs';

/** @param {import("@cloudflare/workers-types").D1Database} db */
export async function migrate(db) {
	const records = await Effect.runPromise(readFlatRecords(stageMigrations('.alchemy/local-' + process.pid)).pipe(Effect.provide(layer)));
	await Effect.runPromise(applyAlchemyFormat({
		table: ALCHEMY_DEFAULT_TABLE, records,
		executor: {
			dialect: 'sqlite',
			query: (sql, params = []) => Effect.promise(async () => (await db.prepare(sql).bind(...params).all()).results),
			batch: statements => Effect.promise(() => db.batch(statements.map(sql => db.prepare(sql))))
		}
	}));
}

/** @param {boolean | string} persist */
export async function localDatabase(persist = false) {
	const worker = new Miniflare(convertV4MiniflareOptions({
		compatibilityDate: '2026-08-06', modules: true, script: 'export default { fetch() { return new Response() } }', d1Databases: ['DB'], d1Persist: persist
	}));
	try {
		const db = await worker.getD1Database('DB');
		await migrate(db);
		return { db, dispose: () => worker.dispose() };
	} catch (cause) {
		await worker.dispose();
		throw cause;
	}
}
