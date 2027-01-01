import { equipment } from '../../lib/recipe';

function isCount(value: number | undefined): value is number {
	return value !== undefined && Number.isSafeInteger(value) && value >= 0;
}

// The calibration is provisional. Never carry a setting across an unknown turn boundary.
export class GrinderSetting {
	turns = $state<number>();
	numbers = $state<number>();
	clicks = $state<number>();

	#steps = $derived.by(() => {
		if (!isCount(this.turns) || !isCount(this.numbers) || !isCount(this.clicks)) return;
		if (this.clicks >= equipment.stepsPerNumber) return;
		const steps = this.numbers * equipment.stepsPerNumber + this.clicks;
		return isCount(steps) ? steps : undefined;
	});

	valid = $derived(this.#steps !== undefined);
	canAdjustFiner = $derived(this.valid && this.#steps !== 0);

	adjust(delta: -1 | 0 | 1) {
		if (this.#steps === undefined) return;
		const steps = this.#steps + delta;
		if (!isCount(steps)) return;
		this.numbers = Math.floor(steps / equipment.stepsPerNumber);
		this.clicks = steps % equipment.stepsPerNumber;
		return `${this.turns}圈 + ${this.numbers}數字 + ${this.clicks}小格`;
	}
}
