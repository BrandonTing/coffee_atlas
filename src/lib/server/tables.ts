import { integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';

export const turns = sqliteTable('turns', {
	id: text().primaryKey(),
	conversation: text().notNull(),
	position: integer().notNull(),
	version: integer().notNull(),
	updated: integer().notNull(),
	message: text().notNull(),
	photo: integer({ mode: 'boolean' }).notNull(),
	plan: text().notNull(),
	answer: text()
}, t => [unique().on(t.conversation, t.position)]);
