import { getConversation, getRecent } from './discover.remote';
import type { PageLoad } from './$types';

export const load = (async ({ url, setHeaders, depends }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	depends('brew:conversation');
	// Await the initial value for SSR. Keep the query for reactive updates after hydration.
	const id = url.searchParams.get('id');
	if (!id) {
		const recent = getRecent();
		const initial = await recent;
		return { id: initial.id, turn: initial.turn, recent, initial, history: null };
	}
	const history = getConversation(id);
	const initial = await history;
	return { id, turn: initial.turn, history, initial, recent: null };
}) satisfies PageLoad;
