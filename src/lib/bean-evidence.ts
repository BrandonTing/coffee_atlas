import type { Turn } from './server/ai-provider.ts';

export const sourceLabels = {
	label: '包裝標示（轉述）', user: '你的描述', photo: '包裝照片辨識（未確認）'
};

export function supportsClaim(turn: Turn, field: string, claim: { source: keyof typeof sourceLabels; value: string }) {
	return claim.source === 'photo'
		? turn.readings?.some(item => item.field === field && item.value === claim.value)
		: turn.message.includes(claim.value);
}
