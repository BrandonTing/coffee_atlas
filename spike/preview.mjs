export function preview(id) {
	if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id)) throw Error('Expected PR number');
	const name = 'atlas-alchemy-pr' + id;
	return {
		name,
		database: name + '-fixture',
		workersDev: { enabled: false, previewsEnabled: false },
		compatibility: { date: '2026-08-06', flags: ['nodejs_compat'] }
	};
}
