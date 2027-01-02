import { stageMigrations } from './deployment/migrations.mjs';
import * as Alchemy from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Redacted } from 'effect';
import { requirePrivateAccount } from './deployment/access.ts';
import { site } from './deployment/site.mjs';

export default Alchemy.Stack(
	'CoffeeAtlas',
	{ providers: Cloudflare.providers(), state: Alchemy.localState() },
	Effect.gen(function* () {
		if ((yield* Alchemy.Stage) !== 'production') throw Error('Expected the production stage');
		const account = yield* Config.String('CLOUDFLARE_ACCOUNT_ID');
		const token = yield* Config.Redacted('CLOUDFLARE_API_TOKEN');
		const owner = yield* Config.String('ATLAS_ACCESS_EMAIL');
		yield* Effect.promise(() => requirePrivateAccount(account, Redacted.value(token), owner));
		const DB = yield* Cloudflare.D1.Database('History', { migrations: stageMigrations() });
		yield* Cloudflare.Website.SvelteKit('Site', {
			...site,
			env: { DB, OPENAI_API_KEY: Config.Redacted('OPENAI_API_KEY'), OPENAI_MODEL: Config.String('OPENAI_MODEL') }
		});
		return { name: site.name };
	})
);
