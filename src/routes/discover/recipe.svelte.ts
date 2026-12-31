import { Equal } from 'effect';
import type { Brewing } from '../../lib/server/ai-provider';
import { recipeIssue, type Plan, type recipeKeys, type stageKeys } from '../../lib/recipe';

type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };
type Draft = Mutable<Plan>;

const storageKey = 'coffee-atlas.brew-defaults.v1';

// Offline example only. The first AI proposal starts without a previous recipe.
function manualExample(dose = 15, iced = false): Draft {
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

export class RecipeDraft {
	preferences = $state({ dose: 15, iced: false, dripper: '', flavor: '' });
	storageNotice = $state('');
	previous = $state.raw<Plan | null>(null);
	#manual = $state.raw(manualExample());
	plan = $state(structuredClone(this.#manual));
	proposed = $derived(this.previous !== null);
	// Equal caches comparisons by identity. Snapshot the mutable draft on every change.
	edited = $derived(!Equal.equals($state.snapshot(this.plan), this.previous ?? this.#manual));
	fixed = $state<Mutable<Brewing['fixed']>>({ fields: [], stages: [] });
	active = $derived(this.proposed || this.edited || this.fixed.fields.length > 0);

	context(revise: boolean): Brewing {
		return {
			revise,
			fixed: this.fixed,
			preferences: this.preferences,
			current: this.active || revise ? {
				...this.plan,
				grind: this.plan.grind.trim(),
				reason: this.plan.reason.trim(),
				stages: this.plan.stages.map(stage => ({ ...stage, agitation: stage.agitation.trim() }))
			} : null,
			previous: this.previous
		};
	}

	async loadDefaults() {
		try {
			const raw = localStorage.getItem(storageKey);
			if (!raw) return;
			const { readDefaults } = await import('../../lib/brew-preferences');
			if (this.active) return;
			const { dose, iced, dripper, flavor } = readDefaults(raw);
			this.preferences = { dose, iced, dripper, flavor };
			this.#manual = manualExample(dose, iced);
			this.plan = structuredClone(this.#manual);
		} catch {
			this.storageNotice = '無法讀取此裝置的預設。';
		}
	}

	saveDefaults() {
		this.preferences.dose = this.plan.dose;
		this.preferences.iced = this.plan.ice > 0;
		try {
			localStorage.setItem(storageKey, JSON.stringify(this.preferences));
			this.storageNotice = '已儲存粉量、冰熱偏好、濾杯和風味目標。';
		} catch {
			this.storageNotice = '無法儲存，設定只用於本次對話。';
		}
	}
	issue = $derived(recipeIssue(this.plan));

	apply(recipe: Plan) {
		// An explicit change to the number of pours may have removed a stage.
		this.fixed.stages.splice(recipe.stages.length);
		this.previous = recipe;
		this.plan = { ...recipe, stages: recipe.stages.map(stage => ({ ...stage })) };
	}

	pin(key: typeof recipeKeys[number]) {
		if (!this.fixed.fields.includes(key)) this.fixed.fields.push(key);
	}

	pinStage(index: number, key: typeof stageKeys[number]) {
		while (this.fixed.stages.length <= index) this.fixed.stages.push([]);
		const keys = this.fixed.stages[index];
		if (!keys.includes(key)) keys.push(key);
		this.pin('pours');
	}

	removePour(index: number) {
		this.plan.stages.splice(index, 1);
		this.fixed.stages.splice(index, 1);
		this.pin('pours');
	}

	setWater(water: number) {
		this.pin('water');
		this.plan.water = water;
		this.plan.stages[this.plan.stages.length - 1].target = water;
	}

	addPour() {
		const stages = this.plan.stages;
		const last = stages[stages.length - 1];
		const target = Math.floor((stages[stages.length - 2].target + last.target) / 2);
		this.fixed.stages.splice(stages.length - 1, 0, []);
		stages.splice(-1, 0, { ...last, target });
		this.pin('pours');
	}
}
