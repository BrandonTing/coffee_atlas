import { Schema } from 'effect';

export const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const photoError = '請選擇 8 MB 以內的 JPEG、PNG 或 WebP 照片。';
export const PackagePhoto = Schema.File.check(Schema.makeFilter(file =>
	file.size > 0 && file.size <= 8 * 1024 * 1024 && photoTypes.includes(file.type) || photoError
));

export const sourceLabels = {
	label: '包裝標示（轉述）', user: '你的描述', photo: '包裝照片辨識（未確認）'
};
