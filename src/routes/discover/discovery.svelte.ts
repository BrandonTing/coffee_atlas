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
	turns = $state<DiscoveryTurn[]>([]);
	#submissionError = $state<SubmissionError>();

	// Keep the original bean description alongside the most recent exchanges.
	#history = $derived(
		this.turns.length <= 12 ? this.turns : [this.turns[0], ...this.turns.slice(-11)]
	);
	historyInput = $derived(discover.fields.history.as('hidden', JSON.stringify(this.#history.map(({ message, explanation }) => ({ message, explanation })))));
	messageInput = discover.fields.message.as('text');
	pending = $derived(discover.pending > 0);
	canSubmit = $derived(!this.pending && !!discover.fields.message.value()?.trim());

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
			form.fields.message.set('');
		}
	});
}
