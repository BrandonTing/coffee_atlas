import { AlchemyContext } from 'alchemy/AlchemyContext';
import * as Alchemy from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import { preview } from './preview.mjs';

// Both modes use filesystem state. Live calls require the separate remote runner.
export const stack = (mode, remote = false) =>
	Alchemy.Stack(
		'CoffeeAtlasSpike',
		{
			providers: Cloudflare.providers(),
			state: Alchemy.localState()
		},
		Effect.gen(function* () {
			if ((yield* AlchemyContext).dev === remote) throw Error('Provider mode mismatch');
			const stage = yield* Alchemy.Stage;
			if (!stage.startsWith('pr')) throw Error('Disposable stage required');
			const { database, ...site } = preview(stage.slice(2));
			if (remote) {
				if (stage !== 'pr15') throw Error('Unexpected stage');
				site.workersDev.enabled = true;
			}
			const DB = yield* Cloudflare.D1.Database('Fixture', { name: database });
			yield* Cloudflare.Website.SvelteKit('Site', {
				...site,
				env: { DB, SPIKE_MODE: mode, SPIKE_DUMMY: 'dummy-only-15' }
			});
			return { name: site.name };
		})
	);
