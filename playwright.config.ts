import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './tests',
	use: {
		...devices['Pixel 7'],
		baseURL: 'http://127.0.0.1:4173'
	},
	webServer: {
		command: 'node deployment/worker.mjs test --ip 127.0.0.1 --port 4173',
		wait: { stdout: /Emulate port (?<emulate_port>\d+)/ },
		timeout: 60_000
	}
});
