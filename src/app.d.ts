declare module 'virtual:stylex:runtime';

declare namespace App {
	interface Platform {
		env: import('./lib/server/openai').ProviderEnv & { DB: import('@cloudflare/workers-types').D1Database };
	}
}
