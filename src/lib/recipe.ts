import { Match } from 'effect';
import type { Brewing, recipeFields } from './server/ai-provider.ts';

export type Plan = typeof recipeFields.Type;

function within(value: number, low: number, high: number) {
	return Number.isFinite(value) && value >= low && value <= high;
}

const invalidDose = ({ dose }: Plan) => !within(dose, 1, 100);
const invalidWaterOrIce = ({ water, ice }: Plan) => !within(water, 1, 2000) || !within(ice, 0, 1000);
const invalidTemperature = ({ temperature }: Plan) => !within(temperature, 50, 100);
const missingReason = ({ reason }: Plan) => !reason.trim();
const missingGrind = ({ grind }: Plan) => !grind.trim();
const invalidBloomTime = ({ bloomSeconds }: Plan) => !within(bloomSeconds, 1, 180);
const invalidDripTime = ({ bloomSeconds, minSeconds, maxSeconds }: Plan) =>
	!within(minSeconds, bloomSeconds + 1, 1200) || !within(maxSeconds, minSeconds, 1200);

const invalidStageCount = ({ stages }: Plan) => !within(stages.length, 2, 10);
const missingAgitation = ({ stages }: Plan) => stages.some(stage => !stage.agitation.trim());
const invalidTargets = ({ stages }: Plan) =>
	stages.some(({ target }, index) =>
		!Number.isFinite(target) || target <= (stages[index - 1]?.target ?? 0));
const wrongFinalTarget = ({ stages, water }: Plan) => stages.at(-1)?.target !== water;

// Order determines which correction the editor shows first.
export const recipeIssue = Match.type<Plan>().pipe(
	Match.when(invalidDose, () => '粉量請填 1–100 g。'),
	Match.when(invalidWaterOrIce, () => '請確認熱水量和冰量。'),
	Match.when(invalidTemperature, () => '水溫請填 50–100°C。'),
	Match.when(missingReason, () => '請填寫配方思路。'),
	Match.when(missingGrind, () => '請填寫研磨度。'),
	Match.when(invalidBloomTime, () => '悶蒸時間請填 1–180 秒。'),
	Match.when(invalidDripTime, () => '請確認滴完時間範圍，需晚於悶蒸結束。'),
	Match.when(invalidStageCount, () => '需要悶蒸與 1–9 段主注水。'),
	Match.when(missingAgitation, () => '請填寫每段擾動方式。'),
	Match.when(invalidTargets, () => '每段累計水量都要比前一段多。'),
	Match.when(wrongFinalTarget, () => '最後一段的累計水量必須等於熱水量。'),
	Match.orElse(() => undefined)
);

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
