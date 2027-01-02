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
	const confirm = other.getByRole('button', { name: '確認刪除' });
	const request = Promise.withResolvers<void>();
	await other.route('**/remote/**', async route => {
		await request.promise;
		await route.abort();
	}, { times: 1 });
	await confirm.tap();
	try {
		await expect(confirm).toBeDisabled();
		await expect(other.getByRole('button', { name: '取消' })).toBeDisabled();
	} finally {
		request.resolve();
	}
	await expect(other.getByRole('alert')).toContainText('刪除失敗');
	await other.getByRole('button', { name: '刪除對話' }).tap();
	await expect(confirm).toBeEnabled();
	await confirm.tap();
	await expect(other).toHaveURL(/\/discover$/);
	await expect(other.getByRole('link', { name: /recent.*待確認/ })).toHaveCount(0);
});

test('retry after a lost response restores the saved reply without another turn', async ({ page }) => {
	await page.goto('/discover');
	await page.getByRole('textbox').fill('SL34，包裝寫 honey and black tea');
	await page.route('**/remote/**', async route => {
		await route.fetch();
		await route.abort();
	}, { times: 1 });
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toBeVisible();
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByRole('article')).toContainText('標示有 honey and black tea。');
	await page.reload();
	await expect(page.getByRole('article')).toHaveCount(1);
});

test('resuming a failed revision keeps its intent and loads local preferences without replacing edits', async ({ page }) => {
	await page.goto('/discover');
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await editor.getByLabel('濾杯').fill('V60');
	await editor.getByText('儲存為此裝置預設').tap();
	await editor.getByLabel('粉量 (g)').fill('19');
	const revise = editor.getByRole('button', { name: '請 AI 調整配方' });
	await revise.tap();
	await expect(editor.getByRole('alert')).toContainText('暫時無法回答');
	await page.reload();
	await page.getByRole('button', { name: /目前配方/ }).tap();
	await expect(revise).toBeEnabled();
	await expect(editor.getByLabel('濾杯')).toHaveValue('V60');
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('19');
});

test('client navigation isolates drafts and restores saved history on Back', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox');
	const photo = page.getByLabel('咖啡豆包裝照片');
	await composer.fill('SL34，包裝寫 honey and black tea · switching');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	const saved = page.url();
	await composer.fill('尚未送出');
	await photo.setInputFiles('tests/fixtures/kenya.png');
	const document = await page.evaluateHandle(() => window.document);
	await page.getByRole('link', { name: '開始新對話' }).tap();
	await expect(page).toHaveURL(/\/discover$/);
	await expect(page.getByRole('article')).toHaveCount(0);
	await expect(composer).toHaveValue('');
	await expect(photo).toHaveValue('');
	await expect(page.getByText('手動建立配方')).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL(saved);
	await expect(page.getByRole('article')).toContainText('switching');
	await expect(composer).toHaveValue('');
	await expect(photo).toHaveValue('');
	await expect(page.getByRole('button', { name: /目前配方/ })).toBeVisible();
	await page.goForward();
	await page.getByRole('link', { name: /switching.*待確認/ }).tap();
	await expect(page.getByRole('article')).toContainText('switching');
	expect(await document.evaluate(original => original === window.document)).toBe(true);
});

test('a late submission cannot redirect a new conversation or replace its draft', async ({ page }) => {
	await page.goto('/discover');
	const reply = Promise.withResolvers<void>();
	const saved = Promise.withResolvers<void>();
	await page.route('**/remote/**', async route => {
		const response = await route.fetch();
		saved.resolve();
		await reply.promise;
		await route.fulfill({ response });
	}, { times: 1 });
	const composer = page.getByRole('textbox');
	await composer.fill('SL34，包裝寫 honey and black tea · late reply');
	await page.getByRole('button', { name: '送出' }).tap();
	await saved.promise;
	await page.getByRole('link', { name: '開始新對話' }).tap();
	await expect(page.getByRole('link', { name: /late reply.*待確認/ })).toBeVisible();
	await composer.fill('另一包豆子');
	const received = page.waitForResponse('**/remote/**');
	reply.resolve();
	await (await received).finished();
	await expect(page.getByRole('article')).toHaveCount(0);
	await expect(composer).toHaveValue('另一包豆子');
	await expect(page).toHaveURL(/\/discover$/);
});

test('each save returns the updated conversation in one request', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox');
	await composer.fill('SL34，包裝寫 honey and black tea');
	const requests: string[] = [];
	page.on('request', request => {
		if (request.resourceType() === 'fetch') requests.push(request.method());
	});
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	await expect(page).toHaveURL(/discover\?id=/);
	expect(requests).toEqual(['POST']);
	await composer.fill('我偏好柑橘，怎麼喝？');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(2);
	expect(requests).toEqual(['POST', 'POST']);
});

test('reopening a recent conversation reads changes made in another tab', async ({ page, context }) => {
	await page.goto('/discover');
	await page.getByRole('textbox').fill('SL34，包裝寫 honey and black tea · other tab');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	const other = await context.newPage();
	await other.goto(page.url());
	await page.getByRole('link', { name: '開始新對話' }).tap();
	await expect(page).toHaveURL(/\/discover$/);
	await other.getByRole('textbox').fill('我偏好柑橘，怎麼喝？');
	await other.getByRole('button', { name: '送出' }).tap();
	await expect(other.getByRole('article')).toHaveCount(2);
	await page.getByRole('link', { name: /other tab.*待確認/ }).tap();
	await expect(page.getByRole('article')).toHaveCount(2);
	await expect(page.getByRole('article').last()).toContainText('我偏好柑橘，怎麼喝？');
});
