import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';

// Alchemy expects a flat SQL directory without Kit's v0 metadata.
export function stageMigrations(dir = '.alchemy/history-sql') {
	rmSync(dir, { recursive: true, force: true });
	mkdirSync(dir, { recursive: true });
	for (const file of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) {
		copyFileSync('drizzle/' + file, dir + '/' + file);
	}
	return dir;
}
