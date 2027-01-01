import { Result, Schema, SchemaIssue } from 'effect';

export const equipment = {
	grinder: '1Zpresso', model: null, closure: 6, clockwise: 'finer',
	stepsPerNumber: 3, stepsPerTurn: null, verified: false
} as const;

export const ranges = [50, 70, 80, 95] as const;
export const levels = ['A', 'B', 'C', 'D'] as const;
export const recipeKeys = ['dose', 'water', 'ice', 'temperature', 'grind', 'bloomSeconds', 'minSeconds', 'maxSeconds', 'pours'] as const;
export const stageKeys = ['target', 'agitation', 'range', 'level'] as const;

export const overrideKeys = [...recipeKeys, ...stageKeys, 'restructure'] as const;

function measurement(minimum: number, maximum: number, message: string) {
	return Schema.Number.annotate({ message })
		.check(Schema.isBetween({ minimum, maximum }, { message }))
		.annotateKey({ messageMissingKey: message });
}

function description(limit: number, message: string) {
	return Schema.Trim.check(
		Schema.isMinLength(1, { message }),
		Schema.isMaxLength(limit, { message: `請勿超過 ${limit} 字。` })
	);
}

export const Dose = measurement(1, 100, '粉量請填 1–100 g。');
const waterIssue = '請確認熱水量和冰量。';
const timeIssue = '請確認滴完時間範圍，需晚於悶蒸結束。';
const targetIssue = '每段累計水量都要比前一段多。';

const PourStage = Schema.Struct({
	target: Schema.Number.annotate({ message: targetIssue })
		.check(Schema.isGreaterThan(0, { message: targetIssue }))
		.annotateKey({ messageMissingKey: targetIssue }),
	range: Schema.Literals(ranges),
	level: Schema.Literals(levels),
	agitation: description(500, '請填寫每段擾動方式。')
});

const Pours = Schema.Array(PourStage).check(
	Schema.isBetweenLength(2, 10, { message: '需要悶蒸與 1–9 段主注水。' }),
	Schema.makeFilter(stages => {
		const index = stages.findIndex((stage, i) => i > 0 && stage.target <= stages[i - 1].target);
		if (index >= 0) return { path: [index, 'target'], issue: targetIssue };
	})
);

export const Recipe = Schema.Struct({
	dose: Dose,
	water: measurement(1, 2000, waterIssue),
	ice: measurement(0, 1000, waterIssue),
	temperature: measurement(50, 100, '水溫請填 50–100°C。'),
	reason: description(6000, '請填寫配方思路。'),
	grind: description(500, '請填寫研磨度。'),
	bloomSeconds: measurement(1, 180, '悶蒸時間請填 1–180 秒。'),
	minSeconds: measurement(2, 1200, timeIssue),
	maxSeconds: measurement(2, 1200, timeIssue),
	stages: Pours
}).check(
	Schema.makeFilter(({ bloomSeconds, minSeconds, maxSeconds }) => {
		if (minSeconds < bloomSeconds + 1) return { path: ['minSeconds'], issue: timeIssue };
		if (maxSeconds < minSeconds) return { path: ['maxSeconds'], issue: timeIssue };
	}),
	Schema.makeFilter(({ stages, water }) => {
		if (stages.at(-1)?.target !== water)
			return { path: ['water'], issue: '最後一段的累計水量必須等於熱水量。' };
	})
);

export type Plan = typeof Recipe.Type;

const decode = Schema.decodeUnknownResult(Recipe);
const format = SchemaIssue.makeFormatterStandardSchemaV1();

export function recipeIssue(plan: Plan) {
	const result = decode(plan);
	return Result.isFailure(result) ? format(result.failure.issue).issues[0]?.message : undefined;
}
