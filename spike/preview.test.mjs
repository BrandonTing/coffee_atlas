import test from 'node:test';
import assert from 'node:assert/strict';
import { preview } from './preview.mjs';

test('only disposable PR stages can produce a private Worker and isolated database', () => {
	for (const id of ['main', '0', '01', '../1', undefined]) assert.throws(() => preview(id));
	const a = preview('15');
	assert.equal(a.name, 'atlas-alchemy-pr15');
	assert.equal(a.workersDev.enabled, false);
	assert.equal(a.workersDev.previewsEnabled, false);
	assert.notEqual(a.database, preview('16').database);
});
