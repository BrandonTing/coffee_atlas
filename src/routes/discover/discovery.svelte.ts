import { supportsClaim } from '../../lib/bean-evidence';
import { PackagePhoto } from '../../lib/package-photo';
import { Schema } from 'effect';
import { Recipe } from '../../lib/recipe';
import { tick } from 'svelte';
import { RecipeDraft } from './recipe.svelte';
import { isHttpError } from '@sveltejs/kit';
import type { DiscoveryTurn } from '../../lib/server/ai-provider';
import { discover } from './discover.remote';

type SubmissionError =
	| { type: 'network' }
	| { type: 'http'; status: number }
	| { type: 'unexpected' };

function classifyFailure(cause: unknown): SubmissionError {
	if (isHttpError(cause)) return { type: 'http', status: cause.status };
	// A TypeError alone doesn't prove that the connection dropped.
	if (cause instanceof TypeError && !navigator.onLine) return { type: 'network' };
	return { type: 'unexpected' };
}

function recoveryMessage(error: SubmissionError) {
	if (error.type === 'network') return '連線中斷，請檢查網路後重試。';
	if (error.type === 'unexpected') return '發生未預期的錯誤，請再試一次。';
	switch (error.status) {
		case 401:
		case 403:
			return '無法驗證這次請求，請確認存取權限後重試。';
		case 429:
			return '請求過於頻繁，請稍後重試。';
		case 503:
			return '服務暫時無法使用，請稍後重試。';
		default:
			return '請求失敗，請再試一次。';
	}
}

// Local editing can validate a recipe while the chat composer is still empty.
const preflight = Schema.toStandardSchemaV1(Schema.Struct({
	photo: Schema.optional(PackagePhoto), explainOnly: Schema.optional(Schema.Boolean),
	recipe: Recipe, message: Schema.String, history: Schema.String, brewing: Schema.String
}));

export class Discovery {
	constructor() {
		$effect(() => {
			// Revalidate after both keyboard changes and programmatic edits to pours.
			void this.recipe.plan;
			void this.photo;
			if (!this.pending) void discover.validate({ all: true, preflightOnly: true });
		});
	}

	recipe = new RecipeDraft(discover.fields.recipe);
	recipeError = $derived(discover.fields.recipe.allIssues()?.[0]?.message);
	turns = $state<DiscoveryTurn[]>([]);
	#submissionError = $state<SubmissionError>();

	// Keep the original description and the evidence behind the latest claims.
	// Fill the remaining slots with recent discussion, in chronological order.
	#history = $derived.by(() => {
		const selected = new Set([0]);
		for (const [field, claim] of Object.entries(this.turns.at(-1)?.claims ?? {})) {
			if (!claim) continue;
			const index = this.turns.findLastIndex(turn => supportsClaim(turn, field, claim));
			if (index >= 0) selected.add(index);
		}
		for (let i = this.turns.length - 1; selected.size < 12 && i >= 0; i--) selected.add(i);
		return this.turns
			.filter((_, index) => selected.has(index))
			.map(({ message, explanation, readings }) => ({ message, explanation, readings }));
	});
	historyInput = $derived(discover.fields.history.as('hidden', JSON.stringify(this.#history)));
	revising = $state(false);
	brewingInput = $derived(discover.fields.brewing.as('hidden', JSON.stringify(this.recipe.context(this.revising))));
	photoElement?: HTMLInputElement;
	photoInput = discover.fields.photo.as('file');
	photo = $derived(discover.fields.photo.value());
	explainInput = discover.fields.explainOnly.as('checkbox');
	removePhoto() {
		// Clearing the remote field alone leaves the browser's FileList populated.
		if (this.photoElement) this.photoElement.value = '';
		discover.fields.photo.set(undefined);
	}
	composing = $derived(!!this.photo || !!discover.fields.explainOnly.value() || (!!discover.fields.message.value() && !this.revising));
	async revise() {
		if (this.pending || this.composing || this.recipeError) return;
		this.revising = true;
		discover.fields.message.set('請依照我的修改重新調整配方。');
		await tick();
		discover.element?.requestSubmit();
	}

	messageInput = discover.fields.message.as('text');
	pending = $derived(discover.pending > 0);
	photoError = $derived(discover.fields.photo.issues()?.[0]?.message);
	canSubmit = $derived(!this.pending && !this.recipeError && !this.photoError && (!!this.photo || !!discover.fields.message.value()?.trim()));

	error = $derived.by(() => {
		if (this.pending) return '';
		if (this.photoError) return this.photoError;
		if (this.#submissionError) return recoveryMessage(this.#submissionError);
		if (discover.fields.allIssues()?.length && !this.recipeError) return '請確認對話內容，並輸入 1 到 2000 字。';
		const result = discover.result;
		return result && 'error' in result ? result.error : '';
	});

	form = discover.preflight(preflight).enhance(async (form) => {
		if (form.pending > 1) return;
		this.#submissionError = undefined;
		try {
			if (!(await form.submit())) return;
		} catch (cause) {
			this.#submissionError = classifyFailure(cause);
			return;
		}
		if (form.result && 'turn' in form.result) {
			this.turns.push(form.result.turn);
			const { recipe, fixed } = form.result.turn;
			if (recipe && fixed) this.recipe.apply(recipe, fixed);
			this.revising = false;
			form.fields.message.set('');
			this.removePhoto();
			form.fields.explainOnly.set(false);
		}
	});
}
