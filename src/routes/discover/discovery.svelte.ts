import type { Turn } from '../../lib/server/ai-provider';
import { discover } from './discover.remote';

export class Discovery {
	turns = $state<Turn[]>([]);
	#networkError = $state(false);

	// Keep the original bean description alongside the most recent exchanges.
	#history = $derived(
		this.turns.length <= 12 ? this.turns : [this.turns[0], ...this.turns.slice(-11)]
	);
	historyInput = $derived(discover.fields.history.as('hidden', JSON.stringify(this.#history)));
	messageInput = discover.fields.message.as('text');
	pending = $derived(discover.pending > 0);
	canSubmit = $derived(!this.pending && !!discover.fields.message.value()?.trim());

	error = $derived.by(() => {
		if (this.pending) return '';
		if (this.#networkError) return '連線中斷，請再試一次。';
		if (discover.fields.allIssues()?.length) return '請確認對話內容，並輸入 1 到 2000 字。';
		const result = discover.result;
		return result && 'error' in result ? result.error : '';
	});

	form = discover.enhance(async (form) => {
		if (form.pending > 1) return;
		this.#networkError = false;
		try {
			if (!(await form.submit())) return;
		} catch {
			this.#networkError = true;
			return;
		}
		if (form.result && 'turn' in form.result) {
			this.turns.push(form.result.turn);
			form.fields.message.set('');
		}
	});
}
