import { expect, test } from '@playwright/test';

test('one mobile conversation preserves label context across two submissions', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	const send = page.getByRole('button', { name: '送出' });
	await composer.fill('SL34 · honey and black tea');
	await send.tap();
	await expect(page.getByText('標示有 honey and black tea。')).toBeVisible();
	await composer.fill('我偏好柑橘，怎麼喝？');
	await send.tap();
	await expect(page.getByText('先探索 SL34 的蜂蜜甜感與紅茶香，再留意柑橘酸質。')).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(2);
	await expect(composer).toHaveValue('');
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('rate limit preserves the draft and manual inputs until a successful retry', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	await composer.fill('水洗豆');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toContainText('請稍後重試');
	await expect(page.getByText('private provider details')).toHaveCount(0);
	await expect(composer).toHaveValue('水洗豆');
	await page.getByRole('spinbutton', { name: 'Dose (g)' }).fill('16');
	await expect(page.getByText('Ratio 1:15')).toBeVisible();
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByText('水洗豆可能喝起來比較清爽。')).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(1);
	await expect(page.getByText('Ratio 1:15')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
});
