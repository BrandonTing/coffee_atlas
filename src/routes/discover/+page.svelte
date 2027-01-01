<script lang="ts">
	import { photoTypes } from '../../lib/package-photo';
	import { Discovery } from './discovery.svelte';
	import RecipeEditor from './RecipeEditor.svelte';
	import BeanDetails from './BeanDetails.svelte';
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';
	import highlands from './highlands.png';

	const discovery = new Discovery();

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
		option: { display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: '2.75rem' },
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
<form {...discovery.form} enctype="multipart/form-data" novalidate>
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

		<input {...discovery.historyInput} />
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
				disabled={discovery.pending} onchange={() => discovery.revising = false} />
		</label>
		<small>JPEG、PNG 或 WebP，最多 8 MB。送出時照片會傳至 OpenAI。</small>
		{#if discovery.photo}
			<button type="button" {...stylex.attrs(styles.attachment)} disabled={discovery.pending}
				onclick={() => discovery.removePhoto()}>移除照片</button>
		{/if}
		<label {...stylex.attrs(styles.option)}>
			<input {...discovery.explainInput} disabled={discovery.pending} onchange={() => discovery.revising = false} />
			這次只要解說
		</label>
		{#if discovery.recipeError}<p role="alert">請先修正目前配方。{discovery.recipeError}</p>{/if}
		{#if discovery.error}<p role="alert">{discovery.error}</p>{/if}
		<button type="submit" {...stylex.attrs(styles.send)} disabled={!discovery.canSubmit}>
			{discovery.pending ? '正在整理…' : discovery.error ? '重試' : '送出'}
		</button>
	</section>
	<RecipeEditor {discovery} />
</form>
