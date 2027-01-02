import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const label = {
	name: 'bag.png', mimeType: 'image/png',
	buffer: readFileSync(new URL('./fixtures/kenya.png', import.meta.url))
};

test('a package photo alone starts an editable recipe and supports text follow-ups', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	const send = page.getByRole('button', { name: '送出' });
	await expect(send).toBeDisabled();
	await page.getByRole('textbox').fill('   ');
	await expect(send).toBeDisabled();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await photo.setInputFiles(label);
	await send.tap();
	const turn = page.getByRole('article').first();
	await expect(turn).toContainText('照片上可讀到 Kenya。');
	await expect(photo).toHaveValue('');
	await turn.getByText('產地', { exact: true }).tap();
	await expect(turn.getByText('包裝照片辨識（未確認） · Kenya')).toBeVisible();
	const recipe = page.getByRole('button', { name: /目前配方/ });
	await recipe.tap();
	const dose = page.getByRole('dialog').getByLabel('粉量 (g)');
	await dose.fill('18');
	await page.getByRole('button', { name: '收合配方' }).tap();
	await page.getByRole('textbox').fill('只想了解產地，不用調整配方。');
	await send.tap();
	await expect(page.getByRole('article').last()).toContainText('照片上的 Kenya 是肯亞。');
	await recipe.tap();
	await expect(dose).toHaveValue('18');
});

test('retry keeps the attachment and explanation-only caption', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	const caption = page.getByRole('textbox');
	await photo.setInputFiles(label);
	await caption.fill('只要介紹產地，不用配方。');
	await page.context().setOffline(true);
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(photo).toHaveValue(/bag.png$/);
	await expect(caption).toHaveValue('只要介紹產地，不用配方。');
	await page.context().setOffline(false);
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByRole('article')).toContainText('肯亞位於東非。');
	await expect(page.getByText('手動建立配方')).toBeVisible();
});

test('remove an unsupported file and get a clarification for an unreadable label', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	await photo.setInputFiles({ ...label, mimeType: 'text/plain', name: 'bag.txt' });
	await expect(page.getByRole('alert')).toContainText('JPEG');
	await page.getByRole('button', { name: '移除照片' }).tap();
	await expect(photo).toHaveValue('');
	await expect(page.getByRole('alert')).toHaveCount(0);
	await photo.setInputFiles(label);
	await page.getByRole('textbox').fill('這張看得清楚嗎？');
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('article')).toContainText('可以補拍');
	await expect(page.getByText('手動建立配方')).toBeVisible();
});

test('a failed photo turn needs reattachment after reload and recovers its evidence and plan', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	const caption = page.getByRole('textbox');
	await caption.fill('這包豆子');
	await photo.setInputFiles({ ...label, buffer: Buffer.from('unreadable') });
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toContainText('JPEG');
	await expect(photo).toHaveValue(/bag.png$/);
	await page.reload();
	await expect(caption).toHaveValue('這包豆子');
	await expect(photo).toHaveValue('');
	await expect(page.getByText(/請重新上傳照片/)).toBeVisible();
	const retry = page.getByRole('button', { name: '重試' });
	await expect(retry).toBeDisabled();
	await photo.setInputFiles(label);
	await retry.tap();
	await expect(page.getByRole('article')).toHaveCount(1);
	await page.reload();
	const turn = page.getByRole('article');
	await expect(turn).toHaveCount(1);
	await turn.getByText('產地', { exact: true }).tap();
	await expect(turn).toContainText('包裝照片辨識（未確認） · Kenya');
	await expect(page.getByRole('button', { name: /目前配方/ })).toBeVisible();
});

test('a replacement photo cannot replay a lost answer for the previous file', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	await photo.setInputFiles(label);
	await page.route('**/remote/**', async route => {
		await route.fetch();
		await route.abort();
	}, { times: 1 });
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toBeVisible();
	await photo.setInputFiles({ ...label, name: 'other.png', buffer: Buffer.from('other') });
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByRole('alert')).toContainText('已更新');
	await expect(page.getByRole('article')).toHaveCount(0);
	await expect(photo).toHaveValue(/other.png$/);
});
