import assert from 'node:assert/strict';
import { expect, test } from '@playwright/test';

test('the Worker renders the home page and serves its stylesheet', async ({ request }) => {
	const home = await request.get('/');
	expect(home.ok()).toBe(true);
	const html = await home.text();
	expect(html).toContain('<title>Coffee Atlas</title>');

	const stylesheet = html.match(/<link[^>]+href="([^"]+\.css)"/)?.[1];
	assert.ok(stylesheet);
	const asset = await request.get(stylesheet);
	expect(asset.ok()).toBe(true);
	expect(asset.headers()['content-type']).toContain('text/css');
});
