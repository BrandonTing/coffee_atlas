import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './tests',
	use: {
		...devices['Pixel 7'],
		baseURL: 'http://127.0.0.1:4173'
	},
	webServer: {
		command: 'npm run preview -- --ip 127.0.0.1 --port 4173',
		wait: { stdout: /Ready on http/ },
		timeout: 60_000,
		env: { WRANGLER_SEND_METRICS: 'false' }
	}
});
