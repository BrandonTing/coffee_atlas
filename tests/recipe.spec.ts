import { test, expect, type Page } from '@playwright/test';

async function ask(page: Page, message: string) {
	await page.getByRole('textbox', { name: '咖啡豆描述或問題' }).fill(message);
	await page.getByRole('button', { name: '送出', exact: true }).tap();
	await expect(page.getByRole('article').last()).toContainText(message);
}

const label = 'SL34，包裝寫 honey and black tea';

test('the proposed recipe opens without moving the conversation and can be edited offline', async ({ page }) => {
	await page.goto('/discover');
	await ask(page, label);
	const scroll = await page.evaluate(() => scrollY);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	const editor = page.getByRole('dialog');
	await expect(editor).toContainText('SL34');
	await expect(editor.getByLabel('配方思路')).toHaveValue(/後段縮小注水範圍/);
	await expect(editor.getByLabel('悶蒸秒數')).toHaveValue('35');
	await expect(editor.getByLabel('第 2 段累計')).toHaveValue('240');
	await page.context().setOffline(true);
	await editor.getByLabel('配方思路').fill('想保留茶香');
	await editor.getByText('＋ 增加一段注水').tap();
	await expect(editor.getByLabel('第 3 段累計')).toHaveValue('240');
	await editor.getByText('移除第 2 段').tap();
	await editor.getByLabel('粉量 (g)').fill('10');
	await editor.getByLabel('熱水量 (g)').fill('160');
	await editor.getByLabel('冰量 (g)').fill('60');
	await expect(editor).toContainText('熱水粉水比 1:16');
	await expect(editor).toContainText('總投入比 1:22');
	await expect(editor.getByLabel('第 2 段累計')).toHaveValue('160');
	await editor.getByRole('button', { name: '收合配方' }).tap();
	expect(await page.evaluate(() => scrollY)).toBe(scroll);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	await expect(editor.getByLabel('冰量 (g)')).toHaveValue('60');
	await expect(editor.getByLabel('配方思路')).toHaveValue('想保留茶香');
	expect(await editor.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('batch edits survive failure, then chat revises the same plan', async ({ page }) => {
	await page.goto('/discover');
	await ask(page, label);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	const editor = page.getByRole('dialog');
	let requests = 0;
	page.on('request', request => { if (request.url().includes('/remote/')) requests++; });
	await editor.getByLabel('粉量 (g)').fill('18');
	await editor.getByLabel('濾杯').fill('V60');
	await editor.getByLabel('第 1 段累計').fill('250');
	const submit = editor.getByRole('button', { name: '請 AI 調整配方' });
	await expect(submit).toBeDisabled();
	await editor.getByLabel('第 1 段累計').fill('140');
	expect(requests).toBe(0);
	await page.context().setOffline(true);
	await submit.tap();
	await expect(editor.getByRole('alert')).toContainText('連線中斷');
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('18');
	await page.context().setOffline(false);
	await submit.tap();
	await expect(editor.getByLabel('配方思路')).toHaveValue(/288/);
	await expect(editor.getByLabel('熱水量 (g)')).toHaveValue('280');
	await expect(editor.getByLabel('粉量 (g)')).toHaveAccessibleDescription('依你的設定保留');
	await expect(editor.getByRole('button', { name: '解除固定' })).toHaveCount(0);
	await editor.getByText('收合配方').tap();
	await ask(page, '改成冰沖');
	await page.getByRole('button', { name: /目前配方.*冰沖/ }).tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('18');
	await expect(editor.getByLabel('冰量 (g)')).toHaveValue('100');
	await editor.getByText('收合配方').tap();
	await ask(page, '改用 20 g 沖煮');
	await page.getByRole('button', { name: /目前配方.*20 g/ }).tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('20');
	await expect(editor.getByLabel('第 1 段累計')).toHaveValue('140');
	await expect(editor.getByLabel('粉量 (g)')).toHaveAccessibleDescription('依你的設定保留');
	await expect(editor.getByText(/固定參數/)).toHaveCount(0);
	await editor.getByText('收合配方').tap();
	const composer = page.getByRole('textbox', { name: '咖啡豆描述或問題' });
	await composer.fill('水溫降低一度');
	await page.getByRole('button', { name: '送出', exact: true }).tap();
	await expect(page.getByRole('alert')).toContainText('暫時無法回答');
	await expect(composer).toHaveValue('水溫降低一度');
	await page.getByRole('button', { name: /目前配方.*20 g/ }).tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('20');
});

test('explicit device defaults and provisional grinder adjustments', async ({ page }) => {
	await page.goto('/discover');
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await editor.getByLabel('粉量 (g)').fill('18');
	await editor.getByLabel('冰量 (g)').fill('100');
	await editor.getByLabel('濾杯').fill('V60');
	await editor.getByText('儲存為此裝置預設').tap();
	await page.reload();
	await page.getByText('手動建立配方').tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('18');
	await expect(editor.getByLabel('冰量 (g)')).not.toHaveValue('0');
	await expect(editor.getByRole('heading', { level: 2 })).toHaveText('手動配方範例');
	await editor.getByLabel('粉量 (g)').fill('16');
	await expect(editor.getByRole('heading', { level: 2 })).toHaveText('配方已修改');
	await editor.getByLabel('粉量 (g)').fill('18');
	await expect(editor.getByRole('heading', { level: 2 })).toHaveText('手動配方範例');
	await expect(editor.getByLabel('濾杯')).toHaveValue('V60');
	await editor.getByText('1Zpresso 刻度試算').tap();
	await editor.getByLabel('圈數').fill('2');
	await editor.getByLabel('數字格').fill('0');
	await editor.getByLabel('小格數').fill('3');
	await expect(editor.getByText('套用刻度')).toBeDisabled();
	await editor.getByLabel('小格數').fill('0');
	await expect(editor.getByText('細一格')).toBeDisabled();
	await expect(editor.getByLabel('研磨度')).toHaveValue('中細');
	await editor.getByLabel('數字格').fill('5');
	await editor.getByLabel('小格數').fill('0');
	await editor.getByLabel('研磨度').fill('');
	await expect(editor.getByRole('alert')).toContainText('請填寫研磨度');
	await editor.getByText('細一格').tap();
	await expect(editor.getByRole('alert')).toHaveCount(0);
	await editor.getByText('細一格').tap();
	await expect(editor.getByLabel('研磨度')).toHaveValue('2圈 + 4數字 + 1小格');
});

test('removing a pour keeps edits attached to the remaining pour', async ({ page }) => {
	await page.goto('/discover');
	await ask(page, label);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	const editor = page.getByRole('dialog');
	await editor.getByLabel('擾動方式').last().fill('改用中心注水');
	await editor.getByText('移除第 1 段').tap();
	await editor.getByText('請 AI 調整配方').tap();
	await expect(editor.getByLabel('配方思路')).toHaveValue(/保留中心注水/);
	await expect(editor.getByLabel('擾動方式').last()).toHaveValue('改用中心注水');
	await expect(editor.getByLabel('範圍').last()).toHaveValue('70');
});

test('equipment preferences alone leave the manual example out of the first proposal', async ({ page }) => {
	await page.goto('/discover');
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await editor.getByLabel('濾杯').fill('V60');
	await editor.getByRole('button', { name: '收合配方' }).tap();
	await expect(page.getByText('手動建立配方')).toBeVisible();
	await ask(page, label);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	await expect(editor.getByLabel('濾杯')).toHaveValue('V60');
	await expect(editor.getByLabel('悶蒸秒數')).toHaveValue('35');
});

test('restoring original values clears the modified heading but keeps explicit settings', async ({ page }) => {
	await page.goto('/discover');
	await ask(page, label);
	await page.getByRole('button', { name: /目前配方/ }).tap();
	const editor = page.getByRole('dialog');
	const heading = editor.getByRole('heading', { level: 2 });
	const dose = editor.getByLabel('粉量 (g)');
	await dose.fill('18');
	await expect(heading).toHaveText('配方已修改');
	await dose.fill('15');
	await expect(heading).toHaveText('AI 建議配方');
	await expect(dose).toHaveAccessibleDescription('依你的設定保留');
	const range = editor.getByLabel('範圍').nth(1);
	const level = editor.getByLabel('起始水位').first();
	await range.selectOption('95');
	await level.selectOption('C');
	await expect(heading).toHaveText('配方已修改');
	await range.selectOption('80');
	await level.selectOption('B');
	await expect(heading).toHaveText('AI 建議配方');
	const target = editor.getByLabel('第 1 段累計');
	await target.fill('150');
	await expect(heading).toHaveText('配方已修改');
	await target.fill('140');
	await expect(heading).toHaveText('AI 建議配方');
});

test('a protected target follows its pour while chat can change the count', async ({ page }) => {
	await page.goto('/discover');
	await ask(page, label);
	const open = page.getByRole('button', { name: /目前配方/ });
	const editor = page.getByRole('dialog');
	await open.tap();
	await editor.getByLabel('第 1 段累計').fill('150');
	await editor.getByText('收合配方').tap();
	await ask(page, '我想讓甜感更明顯');
	await open.tap();
	await expect(editor.getByLabel('第 1 段累計')).toHaveValue('100');
	await expect(editor.getByLabel('第 1 段累計')).toHaveAccessibleDescription('');
	await expect(editor.getByLabel('第 2 段累計')).toHaveValue('150');
	await expect(editor.getByLabel('第 2 段累計')).toHaveAccessibleDescription('依你的設定保留');
	await editor.getByText('移除第 1 段').tap();
	await expect(editor.getByLabel('第 1 段累計')).toHaveAccessibleDescription('依你的設定保留');
	await editor.getByText('收合配方').tap();
	await page.getByRole('textbox').fill('我想讓甜感更明顯');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toContainText('暫時無法回答');
});

test('offline preflight marks the invalid field and clears errors after corrections', async ({ page }) => {
	await page.goto('/discover');
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await page.context().setOffline(true);
	const dose = editor.getByLabel('粉量 (g)');
	const submit = editor.getByRole('button', { name: '請 AI 調整配方' });
	await dose.fill('');
	await expect(dose).toHaveAttribute('aria-invalid', 'true');
	await expect(editor.getByRole('alert')).toContainText('粉量請填');
	await expect(submit).toBeDisabled();
	await dose.fill('15');
	await expect(editor.getByRole('alert')).toHaveCount(0);
	const target = editor.getByLabel('第 1 段累計');
	await target.fill('10');
	await expect(target).toHaveAttribute('aria-invalid', 'true');
	await expect(editor.getByRole('alert')).toContainText('每段累計水量');
	await editor.getByText('移除第 1 段').tap();
	await expect(editor.getByRole('alert')).toHaveCount(0);
	await expect(submit).toBeEnabled();
	await editor.getByLabel('最短 (秒)').fill('200');
	await expect(editor.getByLabel('最長 (秒)')).toHaveAttribute('aria-invalid', 'true');
	await editor.getByLabel('最長 (秒)').fill('220');
	await expect(editor.getByRole('alert')).toHaveCount(0);
});

test('invalid device preferences fall back to defaults and can be replaced', async ({ page }) => {
	await page.goto('/discover');
	await page.evaluate(() => localStorage.setItem('coffee-atlas.brew-defaults.v1',
		JSON.stringify({ dose: 0, iced: true, dripper: 'V60', flavor: '' })));
	await page.reload();
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await expect(editor).toContainText('儲存的設定格式有誤，已使用預設值。');
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('15');
	await expect(editor.getByLabel('濾杯')).toHaveValue('');
	await editor.getByLabel('粉量 (g)').fill('17');
	await editor.getByText('儲存為此裝置預設').tap();
	await expect(editor).toContainText('已儲存粉量');
	await page.reload();
	await page.getByText('手動建立配方').tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('17');
});

test('blocked browser storage keeps preferences usable for this conversation', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() { throw new DOMException('Storage denied', 'SecurityError'); }
		});
	});
	await page.goto('/discover');
	await page.getByText('手動建立配方').tap();
	const editor = page.getByRole('dialog');
	await expect(editor).toContainText('無法讀取此裝置的預設。');
	await editor.getByLabel('粉量 (g)').fill('18');
	await editor.getByLabel('濾杯').fill('V60');
	await editor.getByText('儲存為此裝置預設').tap();
	await expect(editor).toContainText('無法儲存，設定只用於本次對話。');
	await editor.getByText('收合配方').tap();
	await page.getByRole('button', { name: /目前配方/ }).tap();
	await expect(editor.getByLabel('粉量 (g)')).toHaveValue('18');
	await expect(editor.getByLabel('濾杯')).toHaveValue('V60');
});
