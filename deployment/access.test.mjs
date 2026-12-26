import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAccess } from './access.ts';

test('production deployment requires exclusive all-traffic owner protection', () => {
	const owner = 'test@example.com';
	const app = { destinations: [{ type: 'all_workers' }], type: 'self_hosted' };
	const rule = { decision: 'allow', include: [{ email: { email: owner } }] };
	verifyAccess([app], [rule], owner);
	for (const apps of [
		[],
		[app, app],
		[{ ...app, public_paths: ["/"] }],
		[{ ...app, path_overrides: ["/"] }],
		[{ ...app, destinations: [{ type: 'all_preview_workers' }] }]
	]) {
		assert.throws(() => verifyAccess(apps, [rule], owner));
	}
	for (const policies of [
		[],
		[rule, rule],
		[{ ...rule, decision: 'bypass' }],
		[{ ...rule, include: [...rule.include, { everyone: {} }] }]
	]) {
		assert.throws(() => verifyAccess([app], policies, owner));
	}
	assert.throws(() => verifyAccess([app], [rule], 'other@example.com'));
});
