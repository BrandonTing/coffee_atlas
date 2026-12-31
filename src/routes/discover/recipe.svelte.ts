import { recipeIssue, type Plan } from '../../lib/recipe';

type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };
type Draft = Mutable<Plan>;

const storageKey = 'coffee-atlas.brew-defaults.v1';

function manual(dose = 15, iced = false): Draft {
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
	previous = $state.raw<Plan>(manual());
	plan = $state(manual());
	proposed = $state(false);
	edited = $state(false);
	context = $derived({
		preferences: this.preferences,
		current: this.proposed || this.edited ? {
			...this.plan,
			grind: this.plan.grind.trim(),
			reason: this.plan.reason.trim(),
			stages: this.plan.stages.map(stage => ({ ...stage, agitation: stage.agitation.trim() }))
		} : null,
		previous: this.proposed || this.edited ? this.previous : null
	});

	loadDefaults() {
		try {
			const raw = localStorage.getItem(storageKey);
			if (!raw) return;
			const { dose, iced, dripper, flavor } = JSON.parse(raw);
			if (!Number.isFinite(dose) || dose < 1 || dose > 100 || typeof iced !== 'boolean' ||
				typeof dripper !== 'string' || dripper.length > 120 ||
				typeof flavor !== 'string' || flavor.length > 120) return;
			this.preferences = { dose, iced, dripper, flavor };
			this.previous = manual(dose, iced);
			this.plan = manual(dose, iced);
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
		this.previous = recipe;
		this.plan = { ...recipe, stages: recipe.stages.map(stage => ({ ...stage })) };
		this.proposed = true;
		this.edited = false;
	}

	setWater(water: number) {
		this.plan.water = water;
		this.plan.stages[this.plan.stages.length - 1].target = water;
	}

	addPour() {
		const stages = this.plan.stages;
		const last = stages[stages.length - 1];
		const target = Math.floor((stages[stages.length - 2].target + last.target) / 2);
		stages.splice(-1, 0, { ...last, target });
		this.edited = true;
	}
}
