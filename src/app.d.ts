declare module 'virtual:stylex:runtime';

declare namespace App {
	interface Platform {
		env: import('./lib/server/openai').ProviderEnv;
	}
}
