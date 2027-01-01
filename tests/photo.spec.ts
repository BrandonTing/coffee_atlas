import { expect, test } from '@playwright/test';

const label = {
	name: 'bag.png', mimeType: 'image/png',
	buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
};

test('a package photo alone starts an editable recipe and supports text follow-ups', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	const send = page.getByRole('button', { name: '送出' });
	await expect(send).toBeDisabled();
	await photo.setInputFiles(label);
	await send.tap();
	const turn = page.getByRole('article').first();
	await expect(turn).toContainText('照片上可讀到 Kenya。');
	await expect(photo).toHaveValue('');
	await turn.getByText('產地', { exact: true }).tap();
	await expect(turn.getByText('包裝照片辨識（未確認） · Kenya')).toBeVisible();
	await expect(page.getByRole('button', { name: /目前配方/ })).toBeVisible();
	await page.getByRole('textbox').fill('產地呢？');
	await send.tap();
	await expect(page.getByRole('article').last()).toContainText('照片上的 Kenya 是肯亞。');
});

test('retry keeps the attachment, caption and explanation-only choice', async ({ page }) => {
	await page.goto('/discover');
	const photo = page.getByLabel('咖啡豆包裝照片');
	const only = page.getByLabel('這次只要解說');
	const caption = page.getByRole('textbox');
	await photo.setInputFiles(label);
	await caption.fill('這個國家在哪裡？');
	await only.check();
	await page.context().setOffline(true);
	await page.getByRole('button', { name: '送出' }).tap();
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(photo).toHaveValue(/bag.png$/);
	await expect(only).toBeChecked();
	await expect(caption).toHaveValue('這個國家在哪裡？');
	await page.context().setOffline(false);
	await page.getByRole('button', { name: '重試' }).tap();
	await expect(page.getByRole('article')).toContainText('照片上可讀到 Kenya。');
	await expect(page.getByText('手動建立配方')).toBeVisible();
	await expect(only).not.toBeChecked();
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
