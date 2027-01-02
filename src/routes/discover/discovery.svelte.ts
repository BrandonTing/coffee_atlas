import { hasDiscoveryInput } from '../../lib/discovery-input';
import { replaceState } from '$app/navigation';
import type { PageData } from './$types';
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
	photo: Schema.optional(PackagePhoto),
	recipe: Recipe, message: Schema.String, conversation: Schema.String, turnId: Schema.String, version: Schema.String, brewing: Schema.String
}));

export class Discovery {
	validate() {
		void discover.validate({ all: true, preflightOnly: true });
	}

	recipe = new RecipeDraft(discover.fields.recipe);
	recipeError = $derived(discover.fields.recipe.allIssues()?.[0]?.message);
	turns = $state<DiscoveryTurn[]>([]);
	#submissionError = $state<SubmissionError>();

	readonly id: string;
	version = $state(0);
	turnId = $state('');
	retrying = $state(false);
	needsPhoto = $state(false);
	stale = $derived(!!discover.result && 'stale' in discover.result && discover.result.stale);
	constructor(data: PageData) {
		this.id = data.id;
		const saved = data.saved;
		this.turnId = saved?.pending?.turn ?? data.turn;
		if (!saved) return;
		this.version = saved.version;
		this.turns = saved.turns;
		const last = saved.turns.at(-1);
		if (!saved.pending && last?.recipe) this.recipe.apply(last.recipe, last.fixed);
		else if (saved.plan) {
			this.recipe.apply(saved.plan.current, saved.plan.fixed);
			this.recipe.previous = saved.plan.previous;
		}
		if (saved.pending) {
			this.retrying = true;
			this.needsPhoto = saved.pending.photo;
			this.revising = saved.plan?.revise ?? false;
			discover.fields.message.set(saved.pending.message);
		}
	}
	get conversationInput() { return discover.fields.conversation.as('hidden', this.id); }
	turnInput = $derived(discover.fields.turnId.as('hidden', this.turnId));
	versionInput = $derived(discover.fields.version.as('hidden', String(this.version)));
	revising = $state(false);
	brewingInput = $derived(discover.fields.brewing.as('hidden', JSON.stringify(this.recipe.context(this.revising))));
	photoElement?: HTMLInputElement;
	photoInput = discover.fields.photo.as('file');
	photo = $derived(discover.fields.photo.value());
	changePhoto() {
		// A lost response may already have committed the old file's readings.
		if (this.#submissionError) this.turnId = crypto.randomUUID();
		this.revising = false;
	}
	removePhoto() {
		this.changePhoto();
		// Clearing the remote field alone leaves the browser's FileList populated.
		if (this.photoElement) this.photoElement.value = '';
		discover.fields.photo.set(undefined);
	}
	composing = $derived(!!this.photo || (!!discover.fields.message.value() && !this.revising));
	async revise() {
		if (this.pending || this.composing || this.recipeError || this.needsPhoto || this.stale) return;
		this.revising = true;
		discover.fields.message.set('請依照我的修改重新調整配方。');
		await tick();
		discover.element?.requestSubmit();
	}

	messageInput = discover.fields.message.as('text');
	pending = $derived(discover.pending > 0);
	photoError = $derived(discover.fields.photo.issues()?.[0]?.message);
	canSubmit = $derived(
		!this.pending && !this.stale && (!this.needsPhoto || !!this.photo) && !this.recipeError && !this.photoError &&
		hasDiscoveryInput(discover.fields.message.value(), this.photo)
	);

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
		if (!form.result || !('version' in form.result)) return;
		this.version = form.result.version;
		const url = new URL(location.href);
		url.searchParams.set('id', this.id);
		replaceState(url, {});
		if ('turn' in form.result && form.result.turn) {
			this.turnId = crypto.randomUUID();
			this.retrying = this.needsPhoto = false;
			this.turns.push(form.result.turn);
			const { recipe, fixed } = form.result.turn;
			if (recipe && fixed) this.recipe.apply(recipe, fixed);
			this.revising = false;
			form.fields.message.set('');
			this.removePhoto();
		} else {
			this.retrying = true;
			this.needsPhoto = !!this.photo;
		}
	});
}
