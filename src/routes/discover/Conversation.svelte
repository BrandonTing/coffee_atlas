<script lang="ts">
	import { photoTypes } from '../../lib/package-photo';
	import { Discovery } from './discovery.svelte';
	import RecipeEditor from './RecipeEditor.svelte';
	import BeanDetails from './BeanDetails.svelte';
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';
	import highlands from './highlands.png';
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';
	import { onDestroy } from 'svelte';
	import { getConversation, getRecent, removeConversation } from './discover.remote';

	let { data, onreload }: { data: PageData; onreload: () => void } = $props();
	const discovery = new Discovery(() => data);
	const recent = $derived(data.recent ? (data.recent.current ?? data.initial).items : []);
	let disposed = false;
	onDestroy(() => { disposed = true; });
	let confirming = $state(false);
	const deleting = $derived(removeConversation.pending > 0);
	let navigationError = $state(false);
	let deleteError = $state('');

	async function openConversation(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		const url = new URL(event.currentTarget.href);
		const id = url.searchParams.get('id');
		const same = url.href === location.href;
		navigationError = false;
		try {
			// Another device may have changed the destination since the last visit.
			await (id ? getConversation(id) : getRecent()).refresh();
			if (disposed) return;
			await goto(url, { replace: same, invalidate: ['brew:conversation'] });
			if (same && !disposed) onreload();
		} catch {
			navigationError = true;
		}
	}

	async function remove() {
		try {
			const failure = await removeConversation({ id: discovery.id, version: discovery.version }).updates();
			if (disposed) return;
			if (!failure) return goto(resolve('/discover'), { replace: true });
			deleteError = failure.error;
		} catch {
			deleteError = '刪除失敗，請稍後重試。';
		}
		confirming = false;
	}

	const styles = stylex.create({
		turn: { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', borderBlockStart: '1px solid #9ca779', paddingBlockStart: '1rem' },
		send: { marginBlock: '0.75rem 1.25rem', width: '100%', minHeight: '2.875rem', backgroundColor: '#ffdc96', color: '#202b24', fontWeight: 700, borderRadius: '0.375rem', cursor: 'pointer' },
		hero: {
			position: 'relative',
			margin: '0.875rem 0 0',
			borderWidth: 2,
			borderStyle: 'solid',
			borderColor: '#9ca779'
		},
		image: { display: 'block', width: '100%', height: 'auto', imageRendering: 'pixelated' },
		region: {
			position: 'absolute',
			insetBlockEnd: 8,
			insetInlineStart: 8,
			backgroundColor: '#202b24',
			color: '#ffdc96',
			padding: '0.25rem 0.5rem',
			fontFamily: 'var(--font-mono)',
			fontWeight: 600,
			fontSize: '0.75rem',
			textTransform: 'uppercase'
		},
		title: { fontSize: 'clamp(1.75rem, 7vw, 2.5rem)', lineHeight: 1.1, margin: '1rem 0 0.25rem' },
		origin: { color: '#eec68b', fontSize: '0.875rem', margin: 0 },
		description: { fontSize: '0.875rem', margin: '0.625rem 0 1rem' },
		attachment: { display: 'block', maxWidth: '100%', minHeight: '2.75rem', marginBlockStart: '0.5rem' },
		label: { fontSize: '0.75rem', fontWeight: 700 },
		input: {
			display: 'block',
			boxSizing: 'border-box',
			width: '100%',
			minHeight: '2.75rem',
			marginBlockStart: '0.25rem',
			paddingInline: '0.375rem',
			borderWidth: 1,
			borderStyle: 'solid',
			borderColor: '#847050',
			backgroundColor: '#fff5dc',
			color: '#2a2922',
			fontSize: '1rem'
		},
	});
</script>

<svelte:head>
	<title>探索咖啡豆 · Coffee Atlas</title>
</svelte:head>

<a href={resolve('/')}>回到 Coffee Atlas</a>
<figure {...stylex.attrs(styles.hero)}>
	<img src={highlands} width="196" height="80" alt="" {...stylex.attrs(styles.image)} />
	<figcaption {...stylex.attrs(styles.region)}>BREW LAB</figcaption>
</figure>
<h1 lang="zh-TW" {...stylex.attrs(styles.title)}>探索咖啡豆</h1>
<nav lang="zh-TW" aria-label="Brew Lab">
	<a href={resolve('/discover')} onclick={openConversation}>開始新對話</a>
	{#if discovery.version}
		<button disabled={discovery.pending} onclick={() => confirming = true}>刪除對話</button>
	{:else}
		<h2>最近對話</h2>
		<div class="history">
			{#if !recent}<p role="alert">無法讀取最近對話。</p>
			{:else if !recent.length}<p>送出後，對話會自動保留在這裡。</p>{/if}
			{#each recent ?? [] as item}
				<a class="recent" onclick={openConversation} href={resolve('/discover') + '?id=' + item.id}>{item.message.slice(0, 45) || '包裝照片'} · 待確認</a>
			{/each}
		</div>
	{/if}
	{#if confirming}
		<p>將刪除對話、摘要和未被引用的配方版本。已確認的紀錄、收藏與相關配方及來源會保留。</p>
		<button disabled={deleting} onclick={() => confirming = false}>取消</button>
		<button disabled={deleting || discovery.pending} onclick={remove}>確認刪除</button>
	{/if}
	{#if navigationError}<p role="alert">無法載入對話，請稍後重試。</p>{/if}
	{#if deleteError}<p role="alert">{deleteError}</p>{/if}
	{#if discovery.stale || deleteError}<a href={resolve('/discover') + '?id=' + discovery.id} onclick={openConversation}>載入最新對話</a>{/if}
</nav>
{#if discovery.failure}
	<p role="alert">{discovery.failure === 'Missing' ? '找不到這段對話。' : '無法讀取對話，請稍後重試。'}</p>
{:else}
<form {...discovery.form} oninput={discovery.validate} enctype="multipart/form-data" novalidate>
	<section lang="zh-TW" aria-label="咖啡豆對話">
		<p {...stylex.attrs(styles.description)}>上傳包裝照片，或告訴我包裝上的文字和你想了解的風味。我們一起看看這支豆子有哪些特色。</p>
		<div aria-live="polite">
			{#each discovery.turns as turn}
				<article {...stylex.attrs(styles.turn)}>
					<strong {...stylex.attrs(styles.origin)}>你</strong>
					{#if turn.readings}<p>包裝照片</p>{/if}
					{#if turn.message}<p>{turn.message}</p>{/if}
					<strong {...stylex.attrs(styles.origin)}>AI 解說 · 風味推測供參考</strong>
					<p>{turn.explanation}</p>
					<BeanDetails {turn} />
				</article>
			{/each}
		</div>

		<input {...discovery.conversationInput} />
		<input {...discovery.turnInput} />
		<input {...discovery.versionInput} />
		{#if discovery.retrying}
			<p>訊息已保留。{discovery.needsPhoto && !discovery.photo ? '請重新上傳照片後重試。' : '重試後才會重新分析。'}</p>
		{/if}
		<input {...discovery.brewingInput} />
		<label {...stylex.attrs(styles.label)}>
			咖啡豆描述或問題
			<textarea {...stylex.attrs(styles.input)} {...discovery.messageInput} rows="3" maxlength="2000"
				placeholder={discovery.turns.length ? '想再問點什麼？也可以直接更正豆子資訊。' : '例如：肯亞 SL34，包裝寫著 honey and black tea'}
				oninput={() => discovery.revising = false} readonly={discovery.pending}></textarea>
		</label>
		<label {...stylex.attrs(styles.label)}>
			咖啡豆包裝照片
			<input bind:this={discovery.photoElement} {...discovery.photoInput} {...stylex.attrs(styles.attachment)} accept={photoTypes.join(',')}
				disabled={discovery.pending} onchange={() => discovery.changePhoto()} />
		</label>
		<small>JPEG、PNG 或 WebP，最多 8 MB。送出時照片會傳至 OpenAI。</small>
		{#if discovery.photo}
			<button type="button" {...stylex.attrs(styles.attachment)} disabled={discovery.pending}
				onclick={() => { discovery.removePhoto(); discovery.validate(); }}>移除照片</button>
		{/if}
		{#if discovery.recipeError}<p role="alert">請先修正目前配方。{discovery.recipeError}</p>{/if}
		{#if discovery.error}<p role="alert">{discovery.error}</p>{/if}
		<button type="submit" {...stylex.attrs(styles.send)} disabled={!discovery.canSubmit}>
			{discovery.pending ? '正在整理…' : discovery.error || discovery.retrying ? '重試' : '送出'}
		</button>
	</section>
	<RecipeEditor {discovery} />
</form>
{/if}

<style>
	nav { margin-block: 1rem; }
	nav button { min-height: 44px; margin-inline-start: .75rem; }
	nav h2 { font-size: 1rem; }
	.history { max-height: 10rem; overflow-y: auto; }
	.recent { display: block; padding-block: .75rem; overflow-wrap: anywhere; border-top: 1px solid #9ca779; }
</style>
