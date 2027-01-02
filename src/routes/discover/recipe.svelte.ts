import { Effect, Equal, Result } from 'effect';
import type { Brewing } from '../../lib/server/ai-provider';
import { GrinderSetting } from './grinder.svelte';
import { loadPreferences, savePreferences } from '../../lib/brew-preferences';
import type { Plan, recipeKeys, stageKeys } from '../../lib/recipe';
import type { discover } from './discover.remote';

type RecipeKey = typeof recipeKeys[number];
type StageKey = typeof stageKeys[number];
type DraftStage = Plan['stages'][number] & { fixed: StageKey[] };

function draftFrom(plan: Plan, fixed: Brewing['fixed']['stages'] = []) {
	return {
		...plan,
		stages: plan.stages.map((stage, i): DraftStage => ({ ...stage, fixed: [...(fixed[i] ?? [])] }))
	};
}

// Offline example only. The first AI proposal starts without a previous recipe.
function manualExample(dose = 15, iced = false): Plan {
	const water = Math.round(dose * (iced ? 10 : 16));
	return {
		dose, water, ice: iced ? Math.round(dose * 6) : 0, temperature: 92, grind: '中細',
		bloomSeconds: 30, minSeconds: 150, maxSeconds: 190,
		stages: [
			{ target: Math.round(dose * 3), level: 'A', range: 70, agitation: '輕晃濕潤粉層' },
			{ target: Math.round(water * 0.6), level: 'B', range: 80, agitation: '穩定繞圈' },
			{ target: water, level: 'B', range: 50, agitation: '中心小圈' }
		],
		reason: '手動範例從總投入比約 1:16 開始，試喝後一次只改一個變因，方便比較。'
	};
}

function ratio(dose: number, water: number) {
	return dose > 0 && water > 0 ? '1:' + Number((water / dose).toFixed(2)) : '—';
}

export class RecipeDraft {
	preferences = $state({ dose: 15, iced: false, dripper: '', flavor: '' });
	storageNotice = $state('');
	previous = $state.raw<Plan | null>(null);
	#manual = $state.raw(manualExample());
	readonly controls: typeof discover.fields.recipe;
	readonly grinder = new GrinderSetting();

	constructor(controls: typeof discover.fields.recipe) {
		this.controls = controls;
		this.controls.set(draftFrom(this.#manual));
	}

	// The form owns the values. Each seeded stage carries its local edit metadata.
	plan = $derived.by(() => this.controls.value() as ReturnType<typeof draftFrom>);
	hotRatio = $derived(ratio(this.plan.dose, this.plan.water));
	totalRatio = $derived(ratio(this.plan.dose, this.plan.water + this.plan.ice));
	proposed = $derived(this.previous !== null);
	// Editing metadata belongs to the draft, outside the values compared with the baseline.
	#values = $derived({
		...this.plan,
		stages: this.plan.stages.map(({ target, range, level, agitation }) => ({ target, range, level, agitation }))
	});
	edited = $derived(!Equal.equals(this.#values, this.previous ?? this.#manual));
	fixedFields = $state<RecipeKey[]>([]);
	active = $derived(this.proposed || this.edited || this.fixedFields.length > 0 ||
		this.plan.stages.some(stage => stage.fixed.length > 0));

	context(revise: boolean) {
		return {
			revise,
			fixed: { fields: this.fixedFields, stages: this.plan.stages.map(stage => stage.fixed) },
			preferences: this.preferences,
			active: this.active,
			previous: this.previous
		};
	}

	loadDefaults(preservePlan: boolean) {
		const result = Effect.runSync(Effect.result(loadPreferences));
		if (Result.isFailure(result)) {
			this.storageNotice = result.failure._tag === 'SchemaError'
				? '儲存的設定格式有誤，已使用預設值。'
				: '無法讀取此裝置的預設。';
			return;
		}
		if (!result.success) return;
		this.preferences = { ...result.success };
		if (preservePlan || this.active) return;
		this.#manual = manualExample(this.preferences.dose, this.preferences.iced);
		this.controls.set(draftFrom(this.#manual));
	}

	saveDefaults() {
		this.preferences.dose = this.plan.dose;
		this.preferences.iced = this.plan.ice > 0;
		this.storageNotice = Effect.runSync(savePreferences(this.preferences).pipe(Effect.match({
			onSuccess: () => '已儲存粉量、冰熱偏好、濾杯和風味目標。',
			onFailure: () => '無法儲存，設定只用於本次對話。'
		})));
	}

	apply(recipe: Plan, fixed: Brewing['fixed']) {
		this.previous = recipe;
		this.fixedFields = [...fixed.fields];
		this.controls.set(draftFrom(recipe, fixed.stages));
	}

	adjustGrind(delta: -1 | 0 | 1) {
		const setting = this.grinder.adjust(delta);
		if (setting === undefined) return;
		this.controls.grind.set(setting);
		this.pin('grind');
	}

	pin(key: RecipeKey) {
		if (!this.fixedFields.includes(key)) this.fixedFields.push(key);
	}

	pinStage(index: number, key: StageKey) {
		const stage = this.plan.stages[index];
		if (stage.fixed.includes(key)) return;
		const updated = { ...stage, fixed: [...stage.fixed, key] };
		this.controls.stages[index].set(updated);
	}

	removePour(index: number) {
		this.controls.stages.set(this.plan.stages.toSpliced(index, 1));
		this.pin('pours');
	}

	setWater(water: number | undefined) {
		this.pin('water');
		this.controls.stages[this.plan.stages.length - 1].target.set(water);
	}

	addPour() {
		const stages = this.plan.stages;
		const last = stages[stages.length - 1];
		const target = Math.floor((stages[stages.length - 2].target + last.target) / 2);
		this.controls.stages.set(stages.toSpliced(-1, 0, { ...last, target, fixed: [] }));
		this.pin('pours');
	}
}
