import { expect, test } from '@playwright/test';

test('Discovery and Brew Journey are accessible from the mobile home', async ({ page }) => {
	const response = await page.goto('/');
	expect(response?.ok()).toBe(true);
	await expect(page.getByRole('heading', { name: 'Coffee Atlas' })).toBeVisible();

	const hasHorizontalOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > window.innerWidth
	);
	expect(hasHorizontalOverflow).toBe(false);

	await page.getByRole('link', { name: 'Discover a bean' }).tap();
	await expect(page.getByRole('heading', { name: 'Discover a bean' })).toBeVisible();
	await page.getByRole('link', { name: 'Back to Coffee Atlas' }).tap();

	await page.getByRole('link', { name: 'Continue a Brew Journey' }).tap();
	await expect(page.getByRole('heading', { name: 'Continue a Brew Journey' })).toBeVisible();
});
