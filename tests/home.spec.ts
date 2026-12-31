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
	await expect(discovery).toHaveCSS('border-top-width', '3px');
	await page.keyboard.press('Tab');
	await expect(discovery).toBeFocused();
	await expect(discovery).toHaveCSS('outline-width', '3px');
	await expect(discovery.getByText('Discover a bean')).toHaveCSS('text-decoration-line', 'underline');
	await discovery.tap();
	await expect(page.getByRole('heading', { name: '探索咖啡豆' })).toBeVisible();
	await page.getByText('手動建立配方').tap();
	await expect(page.getByText('粉水比 1:16')).toBeVisible();
	await page.getByRole('spinbutton', { name: '粉量 (g)' }).fill('16');
	await expect(page.getByText('粉水比 1:15')).toBeVisible();
	await page.getByText('收合配方').tap();
	await page.getByRole('link', { name: '回到 Coffee Atlas' }).tap();

	await page.getByRole('link', { name: 'Continue a Brew Journey' }).tap();
	await expect(page.getByRole('heading', { name: 'Continue a Brew Journey' })).toBeVisible();
});
