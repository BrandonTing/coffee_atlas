import { expect, test } from '@playwright/test';

test('one mobile conversation preserves label context across two submissions', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	const send = page.getByRole('button', { name: '送出' });
	await composer.fill('SL34，包裝寫 honey and black tea');
	await expect(composer).toHaveCSS('color', 'rgb(42, 41, 34)');
	await send.tap();
	await expect(page.getByText('標示有 honey and black tea。')).toBeVisible();
	await composer.fill('我偏好柑橘，怎麼喝？');
	await send.tap();
	await expect(page.getByText('先探索 SL34 的蜂蜜甜感與紅茶香，再留意柑橘酸質。')).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(2);
	await expect(composer).toHaveValue('');
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('rate limit preserves the draft and manual inputs until a successful retry', async ({ page, request }) => {
	const reset = await request.post(`http://127.0.0.1:${process.env.EMULATE_PORT}/_ai/reset`, {
		maxRedirects: 0
	});
	expect(reset.ok()).toBe(true);
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	await composer.fill('水洗豆');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toContainText('請稍後重試');
	await expect(page.getByText('private provider details')).toHaveCount(0);
	await expect(composer).toHaveValue('水洗豆');
	await page.getByText('手動建立配方').tap();
	await page.getByRole('spinbutton', { name: '粉量 (g)' }).fill('16');
	await expect(page.getByText('粉水比 1:15')).toBeVisible();
	await page.getByRole('button', { name: '收合配方' }).tap();
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByText('水洗豆可能喝起來比較清爽。')).toBeVisible();
	await expect(page.getByRole('article')).toHaveCount(1);
	await page.getByText('目前配方').tap();
	await expect(page.getByText('粉水比 1:15')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('server validation keeps an oversized draft editable without creating a turn', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	await composer.evaluate((field) => field.removeAttribute('maxlength'));
	const oversized = '豆'.repeat(2001);
	await composer.fill(oversized);
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toContainText('2000');
	await expect(composer).toHaveValue(oversized);
	await expect(page.getByRole('article')).toHaveCount(0);
	await composer.fill('  SL34，包裝寫 honey and black tea  ');
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByText('標示有 honey and black tea。')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a network failure preserves the draft and retry adds only one turn', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	const label = 'SL34，包裝寫 honey and black tea';
	await composer.fill(label);
	await expect(page.getByRole('button', { name: '送出' })).toBeEnabled();
	await page.context().setOffline(true);
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toHaveText('連線中斷，請檢查網路後重試。');
	await expect(composer).toHaveValue(label);
	await expect(page.getByRole('article')).toHaveCount(0);
	await page.context().setOffline(false);
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	await expect(page.getByRole('alert')).toHaveCount(0);
	await expect(composer).toHaveValue('');
});

test('submission failures show safe recovery messages and preserve the draft', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	await composer.fill('SL34，包裝寫 honey and black tea');
	const button = page.locator('form button[type=submit]');
	await expect(button).toBeEnabled();
	for (const [status, message] of [
		[401, '無法驗證這次請求，請確認存取權限後重試。'],
		[403, '無法驗證這次請求，請確認存取權限後重試。'],
		[429, '請求過於頻繁，請稍後重試。'],
		[503, '服務暫時無法使用，請稍後重試。'],
		[418, '請求失敗，請再試一次。'],
		[200, '發生未預期的錯誤，請再試一次。']
	] as const) {
		await page.route('**/remote/**', route => route.fulfill({
			status, contentType: 'text/plain', body: 'private server details'
		}), { times: 1 });
		await button.tap();
		await expect(page.getByRole('alert')).toHaveText(message);
		await expect(composer).toHaveValue('SL34，包裝寫 honey and black tea');
		await expect(page.getByRole('article')).toHaveCount(0);
	}
	await button.tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('bean details distinguish reported wording, unknowns and AI reasoning on mobile', async ({ page }) => {
	await page.goto('/discover');
	await page.getByRole('textbox').fill('SL34，包裝寫 honey and black tea');
	await page.getByRole('button', { name: '送出' }).tap();
	const turn = page.getByRole('article');
	await expect(turn.getByText('標示有 honey and black tea。')).toBeVisible();
	await expect(turn.getByText('你的描述 · SL34')).toBeHidden();
	for (const title of ['豆款與風味', '產地', '品種', '處理法', '焙度', '沖煮思路']) {
		await turn.getByText(title, { exact: true }).tap();
	}
	await expect(turn.getByText('包裝標示（轉述） · honey and black tea')).toBeVisible();
	await expect(turn.getByText('你的描述 · SL34')).toBeVisible();
	for (const field of ['國家', '產區', '莊園', '處理方式', '烘焙程度']) {
		await expect(turn.getByText(field + ' · 未知')).toBeVisible();
	}
	await expect(turn.getByText('AI 推測 · 不能推斷是蜜處理，honey 在這裡是風味詞。')).toBeVisible();
	await expect(turn.getByText(/先固定粉水比/)).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a conversational correction updates the next answer without rewriting the original', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox');
	const send = page.getByRole('button', { name: '送出' });
	await composer.fill('SL34，包裝寫 honey and black tea');
	await send.tap();
	const turns = page.getByRole('article');
	await expect(turns).toHaveCount(1);
	await turns.first().getByText('品種', { exact: true }).tap();
	await composer.fill('更正，品種是 SL28，焙度是淺焙');
	await send.tap();
	await expect(turns).toHaveCount(2);
	const latest = turns.last();
	await latest.getByText('品種', { exact: true }).tap();
	await latest.getByText('焙度', { exact: true }).tap();
	await latest.getByText('豆款與風味', { exact: true }).tap();
	await expect(latest.getByText('你的描述 · SL28')).toBeVisible();
	await expect(latest.getByText('你的描述 · 淺焙')).toBeVisible();
	await expect(latest.getByText('包裝標示（轉述） · honey and black tea')).toBeVisible();
	await expect(turns.first().getByText('你的描述 · SL34')).toBeVisible();
});

test('the corrected variety stays in context past twelve exchanges', async ({ page }) => {
	await page.goto('/discover');
	const composer = page.getByRole('textbox');
	for (let i = 0; i < 14; i++) {
		const message = ['SL34，包裝寫 honey and black tea', '更正，品種是 SL28，焙度是淺焙'][i];
		await composer.fill(message ?? '再說明一下');
		await page.getByRole('button', { name: '送出' }).tap();
		await expect(page.getByRole('article')).toHaveCount(i + 1);
	}
	const latest = page.getByRole('article').last();
	await latest.getByText('品種', { exact: true }).tap();
	await expect(latest.getByText('你的描述 · SL28')).toBeVisible();
});

test('Discover loads self-hosted heading and measurement fonts on mobile', async ({ page }) => {
	await page.goto('/discover');
	await expect(page.getByRole('heading', { name: '探索咖啡豆' })).toHaveCSS('font-family', /Noto Serif TC/);
	await page.getByText('手動建立配方').tap();
	await expect(page.getByRole('spinbutton', { name: '粉量 (g)' })).toHaveCSS('font-family', /IBM Plex Mono/);
	const fonts = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family);
	});
	expect(fonts).toEqual(expect.arrayContaining(['Noto Serif TC', 'IBM Plex Mono']));
});
