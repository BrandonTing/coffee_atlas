import type { D1Database } from '@cloudflare/workers-types';
import { and, desc, eq, isNotNull, isNull, max, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { Context, Effect, Schema } from 'effect';
import { BeanExplanation, context, turn } from './ai-provider.ts';
import { Recipe } from '../recipe.ts';
import { turns } from './tables.ts';

const plan = Schema.NullOr(Schema.Struct({
	current: Recipe, revise: Schema.Boolean, previous: context.fields.previous, fixed: context.fields.fixed
}));
const answer = Schema.Struct({ ...BeanExplanation.fields, ...turn.fields, fixed: context.fields.fixed });
const row = Schema.Struct({
	id: Schema.String.check(Schema.isUUID()), version: Schema.Int, message: Schema.String, photo: Schema.Boolean,
	plan: Schema.fromJsonString(plan), answer: Schema.NullOr(Schema.fromJsonString(answer))
});
type Input = { message: string; photo: boolean; plan: typeof plan.Type };

const summaries = Schema.Array(Schema.Struct({
	id: Schema.String.check(Schema.isUUID()), message: Schema.String
}));
const stale = Effect.fail({ _tag: 'Stale' } as const);
function query<A>(run: () => PromiseLike<A>) {
	return Effect.tryPromise({ try: async () => run(), catch: () => ({ _tag: 'Storage' } as const) });
}

type StorageFailure = { readonly _tag: 'Storage' };
type PersistenceFailure = StorageFailure | Schema.SchemaError;
type Missing = { readonly _tag: 'Missing' };
type Stale = { readonly _tag: 'Stale' };
type Answer = typeof answer.Type;
type Conversation = {
	version: number;
	plan: typeof plan.Type;
	turns: Answer[];
	pending: (Input & { turn: string }) | null;
};

export class ConversationHistory extends Context.Service<
	ConversationHistory,
	{
		readonly recent: () => Effect.Effect<typeof summaries.Type, PersistenceFailure>;
		readonly load: (id: string) => Effect.Effect<Conversation, PersistenceFailure | Missing>;
		readonly begin: (id: string, version: number, turn: string, input: Input) =>
			Effect.Effect<{ version: number; replay: Answer | null }, PersistenceFailure | Missing | Stale>;
		readonly complete: (id: string, version: number, turn: string, result: Answer) =>
			Effect.Effect<number, PersistenceFailure | Stale>;
		readonly remove: (id: string, version: number) => Effect.Effect<void, StorageFailure | Stale>;
	}
>()('coffee-atlas/ConversationHistory') {}

export function d1History(binding: D1Database) {
	const db = drizzle(binding);
	const thread = (id: string) => eq(turns.conversation, id);
	const pendingTurn = (id: string, turn: string, version: number) =>
		and(thread(id), eq(turns.id, turn), eq(turns.version, version), isNull(turns.answer));
	function load(id: string) {
		return Effect.gen(function* () {
			const data = yield* query(() => db.select().from(turns).where(thread(id)).orderBy(turns.position));
			const rows = yield* Schema.decodeUnknownEffect(Schema.Array(row))(data);
			const last = rows.at(-1);
			if (!last) return yield* Effect.fail({ _tag: 'Missing' } as const);
			const { message, photo, plan, version } = last;
			return {
				version, plan, lastId: last.id, photo, turns: rows.flatMap(r => r.answer ? [r.answer] : []),
				pending: last.answer ? null : { message, photo, plan, turn: last.id }
			};
		});
	}

	function begin(id: string, version: number, turn: string, input: Input) {
		return Effect.gen(function* () {
			const values = { ...input, plan: JSON.stringify(input.plan), updated: Date.now(), version: version + 1 };
			const initial = { ...values, id: turn, conversation: id, position: 1 };
			const result = yield* query(() => {
				if (!version) return db.insert(turns).values(initial).onConflictDoNothing().returning();
				// Append only from a completed predecessor. A unique position arbitrates concurrent appends.
				return db.insert(turns).select(db.select({
					id: sql`${turn}`, conversation: turns.conversation, position: sql`${turns.position} + 1`,
					version: sql`${values.version}`, updated: sql`${values.updated}`, message: sql`${input.message}`,
					photo: sql`${Number(input.photo)}`, plan: sql`${values.plan}`, answer: sql`null`
				}).from(turns).where(and(thread(id), eq(turns.version, version), isNotNull(turns.answer))).getSQL())
					.onConflictDoNothing().returning();
			});
			if (result.length) return { version: values.version, replay: null };
			const current = yield* load(id);
			if (current.lastId !== turn) return yield* stale;
			const previous = current.turns.at(-1);
			const same = current.photo === input.photo && JSON.stringify(current.plan) === values.plan;
			if (!current.pending) {
				if (same && previous?.message === input.message && current.version === version + 2)
					return { version: current.version, replay: previous };
				return yield* stale;
			}
			// The client may have lost the response after the first write.
			if (current.version === version + 1 && same && current.pending.message === input.message)
				return { version: current.version, replay: null };
			if (current.photo && !input.photo) return yield* stale;
			const [retry] = yield* query(() => db.update(turns).set(values)
				.where(pendingTurn(id, turn, version)).returning());
			if (!retry) return yield* stale;
			return { version: values.version, replay: null };
		});
	}
	function complete(id: string, version: number, turn: string, result: typeof answer.Type) {
		return Effect.gen(function* () {
			const encoded = yield* Schema.encodeEffect(Schema.fromJsonString(answer))(result);
			const rows = yield* query(() => db.update(turns)
				.set({ answer: encoded, version: version + 1, updated: Date.now() })
				.where(pendingTurn(id, turn, version))
				.returning({ id: turns.id }));
			if (!rows.length) return yield* stale;
			return version + 1;
		});
	}

	function remove(id: string, version: number) {
		return Effect.gen(function* () {
			const latest = db.select({ version: max(turns.version) }).from(turns).where(thread(id));
			const rows = yield* query(() => db.delete(turns).where(and(thread(id), sql`(${latest}) = ${version}`))
				.returning({ id: turns.id }));
			if (!rows.length) return yield* stale;
		});
	}

	function recent() {
		const latest = db.select({ id: turns.conversation, updated: max(turns.updated).as('latest') })
			.from(turns).groupBy(turns.conversation).as('recent');
		return query(() => db.select({ id: turns.conversation, message: turns.message })
			.from(turns).innerJoin(latest, eq(latest.id, turns.conversation))
			.where(eq(turns.position, 1)).orderBy(desc(latest.updated)).limit(20))
			.pipe(Effect.flatMap(Schema.decodeUnknownEffect(summaries)));
	}
	return ConversationHistory.of({ load, begin, complete, remove, recent });
}
