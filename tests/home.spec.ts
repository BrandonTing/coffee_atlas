import { expect, test } from '@playwright/test';

test('Discovery and Brew Journey are accessible from the mobile home', async ({ page }) => {
	const response = await page.goto('/');
	expect(response?.ok()).toBe(true);
	await expect(page.getByRole('heading', { name: 'Coffee Atlas' })).toBeVisible();

	const hasHorizontalOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > window.innerWidth
	);
	expect(hasHorizontalOverflow).toBe(false);

	const discovery = page.getByRole('link', { name: 'Discover a bean' });
	await expect(discovery).toHaveCSS('display', 'grid');
	await expect(discovery).toHaveCSS('border-top-width', '1px');
	await page.keyboard.press('Tab');
	await expect(discovery).toBeFocused();
	await expect(discovery).toHaveCSS('outline-width', '3px');
	await expect(discovery.getByText('Discover a bean')).toHaveCSS('text-decoration-line', 'underline');
	await discovery.tap();
	await expect(page.getByRole('heading', { name: 'Discover a bean' })).toBeVisible();
	await expect(page.getByText('Ratio 1:16', { exact: true })).toBeVisible();
	await page.getByRole('spinbutton', { name: 'Dose (g)' }).fill('16');
	await expect(page.getByText('Ratio 1:15', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Back to Coffee Atlas' }).tap();

	await page.getByRole('link', { name: 'Continue a Brew Journey' }).tap();
	await expect(page.getByRole('heading', { name: 'Continue a Brew Journey' })).toBeVisible();
});
