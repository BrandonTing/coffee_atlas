type AccessApp = {
	type: string;
	destinations?: { type: string }[];
	public_paths?: unknown[];
	path_overrides?: unknown[];
};
type Policy = { decision: string; include?: { email?: { email: string } }[] };

export function verifyAccess(apps: AccessApp[], policies: Policy[], owner: string) {
	const [app] = apps;
	const [rule] = policies;
	if (
		!owner ||
		apps.length !== 1 ||
		app.type !== 'self_hosted' ||
		app.destinations?.length !== 1 ||
		app.destinations[0].type !== 'all_workers' ||
		app.public_paths?.length ||
		app.path_overrides?.length ||
		policies.length !== 1 ||
		rule.decision !== 'allow' ||
		rule.include?.length !== 1 ||
		rule.include[0].email?.email !== owner
	) {
		throw Error('Expected one owner-only Access policy for all Workers');
	}
}

export async function requirePrivateAccount(account: string, token: string, owner: string) {
	if (!owner || !token || !/^[a-f0-9]{32}$/i.test(account ?? ''))
		throw Error('Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and ATLAS_ACCESS_EMAIL');
	async function list(path: string) {
		const response = await fetch(
			'https://api.cloudflare.com/client/v4/accounts/' + account + '/access/apps' + path,
			{
				headers: { Authorization: 'Bearer ' + token },
				redirect: 'error',
				signal: AbortSignal.timeout(15000)
			}
		);
		if (!response.ok)
			throw Error('Unable to read Cloudflare Access (HTTP ' + response.status + ')');
		const data = await response.json();
		if (!data.success || data.result_info?.total_pages > 1 || data.result.length !== 1)
			throw Error('Expected one Access application and one policy');
		return data.result;
	}
	const apps = await list('');
	verifyAccess(apps, await list('/' + apps[0].id + '/policies'), owner);
}
