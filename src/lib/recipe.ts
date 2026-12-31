import type { Brewing, recipeFields } from './server/ai-provider.ts';

export type Plan = typeof recipeFields.Type;

export function recipeIssue(plan: Plan): string | undefined {
	const { dose, water, ice, temperature, bloomSeconds, stages, minSeconds, maxSeconds } = plan;
	const within = (n: number, low: number, high: number) => Number.isFinite(n) && n >= low && n <= high;
	if (!within(dose, 1, 100)) return '粉量請填 1–100 g。';
	if (!within(water, 1, 2000) || !within(ice, 0, 1000)) return '請確認熱水量和冰量。';
	if (!within(temperature, 50, 100)) return '水溫請填 50–100°C。';
	if (!plan.reason.trim()) return '請填寫配方思路。';
	if (!plan.grind.trim()) return '請填寫研磨度。';
	if (!within(bloomSeconds, 1, 180)) return '悶蒸時間請填 1–180 秒。';
	if (!within(minSeconds, bloomSeconds + 1, 1200) || !within(maxSeconds, minSeconds, 1200))
		return '請確認滴完時間範圍，需晚於悶蒸結束。';
	if (!within(stages.length, 2, 10)) return '需要悶蒸與 1–9 段主注水。';
	let previous = 0;
	for (const stage of stages) {
		if (!stage.agitation.trim()) return '請填寫每段擾動方式。';
		if (!Number.isFinite(stage.target) || stage.target <= previous) return '每段累計水量都要比前一段多。';
		previous = stage.target;
	}
	if (previous !== water) return '最後一段的累計水量必須等於熱水量。';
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
	for (const key of fixed.fields) {
		if (key === 'pours' ? current.stages.length !== next.stages.length : current[key] !== next[key])
			return false;
	}
	return fixed.stages.every((keys, i) =>
		keys.every(key => current.stages[i]?.[key] === next.stages[i]?.[key]));
}
