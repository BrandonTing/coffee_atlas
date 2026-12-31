import type { Brewing, recipeFields } from './server/ai-provider.ts';

export type Plan = typeof recipeFields.Type;

function within(value: number, low: number, high: number) {
	return Number.isFinite(value) && value >= low && value <= high;
}

function increasingTargets({ stages }: Plan) {
	return stages.every(({ target }, index) =>
		Number.isFinite(target) && target > (stages[index - 1]?.target ?? 0));
}

function validTiming({ bloomSeconds, minSeconds, maxSeconds }: Plan) {
	return within(minSeconds, bloomSeconds + 1, 1200) && within(maxSeconds, minSeconds, 1200);
}

// Order determines which correction the editor shows first.
const rules: { valid: (plan: Plan) => boolean; message: string }[] = [
	{ valid: p => within(p.dose, 1, 100), message: '粉量請填 1–100 g。' },
	{ valid: p => within(p.water, 1, 2000) && within(p.ice, 0, 1000), message: '請確認熱水量和冰量。' },
	{ valid: p => within(p.temperature, 50, 100), message: '水溫請填 50–100°C。' },
	{ valid: p => !!p.reason.trim(), message: '請填寫配方思路。' },
	{ valid: p => !!p.grind.trim(), message: '請填寫研磨度。' },
	{ valid: p => within(p.bloomSeconds, 1, 180), message: '悶蒸時間請填 1–180 秒。' },
	{ valid: validTiming, message: '請確認滴完時間範圍，需晚於悶蒸結束。' },
	{ valid: p => within(p.stages.length, 2, 10), message: '需要悶蒸與 1–9 段主注水。' },
	{ valid: p => p.stages.every(stage => !!stage.agitation.trim()), message: '請填寫每段擾動方式。' },
	{ valid: increasingTargets, message: '每段累計水量都要比前一段多。' },
	{ valid: p => p.stages.at(-1)?.target === p.water, message: '最後一段的累計水量必須等於熱水量。' }
];

export function recipeIssue(plan: Plan) {
	return rules.find(rule => !rule.valid(plan))?.message;
}

export const equipment = {
	grinder: '1Zpresso', model: null, closure: 6, clockwise: 'finer',
	stepsPerNumber: 3, stepsPerTurn: null, verified: false
} as const;

export const ranges = [50, 70, 80, 95] as const;
export const levels = ['A', 'B', 'C', 'D'] as const;
export const recipeKeys = ['dose', 'water', 'ice', 'temperature', 'grind', 'bloomSeconds', 'minSeconds', 'maxSeconds', 'pours'] as const;
export const stageKeys = ['target', 'agitation', 'range', 'level'] as const;

export function respectsEdits(current: Plan, next: Plan, fixed: Brewing['fixed']) {
	const sameFields = fixed.fields.every(key => key === 'pours'
		? current.stages.length === next.stages.length
		: current[key] === next[key]);
	const sameStages = fixed.stages.every((keys, i) =>
		keys.every(key => current.stages[i]?.[key] === next.stages[i]?.[key]));
	return sameFields && sameStages;
}
