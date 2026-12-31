import { tick } from 'svelte';
import { revisionMessage } from '../../lib/recipe';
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

export class Discovery {
	recipe = new RecipeDraft();
	turns = $state<DiscoveryTurn[]>([]);
	#submissionError = $state<SubmissionError>();

	// Keep the original description and the evidence behind the latest claims.
	// Fill the remaining slots with recent discussion, in chronological order.
	#history = $derived.by(() => {
		const selected = new Set([0]);
		for (const claim of Object.values(this.turns.at(-1)?.claims ?? {})) {
			if (!claim) continue;
			const index = this.turns.findLastIndex((turn) => turn.message.includes(claim.value));
			if (index >= 0) selected.add(index);
		}
		for (let i = this.turns.length - 1; selected.size < 12 && i >= 0; i--) selected.add(i);
		return this.turns
			.filter((_, index) => selected.has(index))
			.map(({ message, explanation }) => ({ message, explanation }));
	});
	historyInput = $derived(discover.fields.history.as('hidden', JSON.stringify(this.#history)));
	brewingInput = $derived(discover.fields.brewing.as('hidden', JSON.stringify({
		...this.recipe.context, revise: discover.fields.message.value() === revisionMessage
	})));
	composing = $derived(!!discover.fields.message.value() && discover.fields.message.value() !== revisionMessage);
	async revise() {
		if (this.pending || this.composing || this.recipe.issue) return;
		discover.fields.message.set(revisionMessage);
		await tick();
		discover.element?.requestSubmit();
	}

	messageInput = discover.fields.message.as('text');
	pending = $derived(discover.pending > 0);
	canSubmit = $derived(!this.pending && !this.recipe.issue && !!discover.fields.message.value()?.trim());

	error = $derived.by(() => {
		if (this.pending) return '';
		if (this.#submissionError) return recoveryMessage(this.#submissionError);
		if (discover.fields.allIssues()?.length) return '請確認對話內容，並輸入 1 到 2000 字。';
		const result = discover.result;
		return result && 'error' in result ? result.error : '';
	});

	form = discover.enhance(async (form) => {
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
			if (form.result.turn.recipe) this.recipe.apply(form.result.turn.recipe);
			form.fields.message.set('');
		}
	});
}
