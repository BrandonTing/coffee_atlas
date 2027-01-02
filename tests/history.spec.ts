import { expect, test } from '@playwright/test';

test('resume a pending bean, reject stale edits and confirm deletion', async ({ page, context }) => {
	await page.goto('/discover');
	const message = 'SL34，包裝寫 honey and black tea · recent';
	await page.getByRole('textbox').fill(message);
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	await page.getByRole('link', { name: '開始新對話' }).tap();
	await page.getByRole('link', { name: /recent.*待確認/ }).tap();
	await expect(page.getByRole('article')).toContainText(message);
	const other = await context.newPage();
	await other.goto(page.url());
	await page.getByRole('textbox').fill('我偏好柑橘，怎麼喝？');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(2);
	await other.getByRole('textbox').fill('更正');
	await other.getByRole('button', { name: '送出' }).tap();
	await expect(other.getByRole('alert')).toContainText('已更新');
	await expect(other.getByRole('textbox')).toHaveValue('更正');
	await other.getByRole('link', { name: '載入最新對話' }).tap();
	await expect(other.getByRole('article')).toHaveCount(2);
	await other.getByRole('button', { name: '刪除對話' }).tap();
	await other.getByRole('button', { name: '取消' }).tap();
	await other.getByRole('button', { name: '刪除對話' }).tap();
	await other.getByRole('button', { name: '確認刪除' }).tap();
	await expect(other).toHaveURL(/\/discover$/);
	await expect(other.getByRole('link', { name: /recent.*待確認/ })).toHaveCount(0);
});
