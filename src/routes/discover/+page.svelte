<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Turn } from '../../lib/server/ai-provider';
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';
	import highlands from './highlands.png';

	let turns = $state<Turn[]>([]);
	let draft = $state('');
	let pending = $state(false);
	let error = $state('');

	let dose = $state<number | undefined>(15);
	let water = $state<number | undefined>(240);
	let ratio = $derived(dose && dose > 0 && water && water > 0
		? `1:${Number((water / dose).toFixed(1))}`
		: undefined);

	import type { SubmitFunction } from './$types';
	const submit: SubmitFunction = ({ cancel }) => {
		if (pending) return cancel();
		pending = true;
		error = '';
		return ({ result }) => {
			pending = false;
			if (result.type === 'success' && result.data?.turn) {
				turns.push(result.data.turn);
				draft = '';
			} else {
				error = result.type === 'failure' ? result.data?.error ?? '請再試一次。' : '連線中斷，請再試一次。';
			}
		};
	};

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
			fontFamily: 'monospace',
			fontWeight: 700,
			fontSize: '0.75rem',
			textTransform: 'uppercase'
		},
		title: { fontFamily: 'Georgia, serif', fontSize: 'clamp(1.75rem, 7vw, 2.5rem)', lineHeight: 1.1, margin: '1rem 0 0.25rem' },
		origin: { color: '#eec68b', fontSize: '0.875rem', margin: 0 },
		description: { fontSize: '0.875rem', margin: '0.625rem 0 1rem' },
		recipe: {
			color: '#2a2922',
			backgroundColor: '#f3e6c5',
			borderWidth: 3,
			borderStyle: 'double',
			borderColor: '#6e5536',
			padding: '0.875rem',
			boxShadow: '3px 3px #0d1814'
		},
		recipeTitle: { margin: '0 0 0.75rem', fontFamily: 'monospace', fontSize: '0.9375rem', letterSpacing: '0.09em', textTransform: 'uppercase' },
		fields: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' },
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
			color: 'inherit',
			fontSize: '1rem'
		},
		ratio: { display: 'block', color: '#344f3a', fontFamily: 'monospace', fontWeight: 700, marginBlockStart: '0.75rem' },
		tip: { margin: '0.625rem 0 0', fontSize: '0.8125rem' }
	});
</script>

<svelte:head>
	<title>Discover a bean · Coffee Atlas</title>
</svelte:head>

<a href={resolve('/')}>Back to Coffee Atlas</a>
<figure {...stylex.attrs(styles.hero)}>
	<img src={highlands} width="196" height="80" alt="" {...stylex.attrs(styles.image)} />
	<figcaption {...stylex.attrs(styles.region)}>BREW LAB</figcaption>
</figure>
<h1 {...stylex.attrs(styles.title)}>Discover a bean</h1>
<section lang="zh-TW" aria-label="咖啡豆對話">
	<p {...stylex.attrs(styles.description)}>把包裝上的文字或你想了解的風味告訴我。我們一起看看這支豆子有哪些特色。</p>
	<div aria-live="polite">
		{#each turns as turn}
			<article {...stylex.attrs(styles.turn)}>
				<strong {...stylex.attrs(styles.origin)}>你</strong>
				<p>{turn.message}</p>
				<strong {...stylex.attrs(styles.origin)}>AI 解說 · 風味推測供參考</strong>
				<p>{turn.explanation}</p>
			</article>
		{/each}
	</div>
	<form method="POST" use:enhance={submit}>
		<input type="hidden" name="history" value={JSON.stringify(turns.slice(-12))} />
		<label {...stylex.attrs(styles.label)}>
			咖啡豆描述或問題
			<textarea {...stylex.attrs(styles.input)} name="message" rows="3" required maxlength="2000"
				placeholder={turns.length ? '想再問點什麼？' : '例如：肯亞 SL34，包裝寫著 honey and black tea'}
				readonly={pending} bind:value={draft}></textarea>
		</label>
		{#if error}<p role="alert">{error}</p>{/if}
		<button {...stylex.attrs(styles.send)} disabled={pending || !draft.trim()}>
			{pending ? '正在整理…' : error ? '重試' : '送出'}
		</button>
	</form>
</section>
<section {...stylex.attrs(styles.recipe)} aria-labelledby="recipe-title">
	<h2 id="recipe-title" {...stylex.attrs(styles.recipeTitle)}>手動試算 · 範例</h2>
	<div {...stylex.attrs(styles.fields)}>
		<label {...stylex.attrs(styles.label)}>
			Dose (g)
			<input {...stylex.attrs(styles.input)} type="number" min="1" step="0.1" bind:value={dose} />
		</label>
		<label {...stylex.attrs(styles.label)}>
			Water (g)
			<input {...stylex.attrs(styles.input)} type="number" min="1" step="1" bind:value={water} />
		</label>
		<label {...stylex.attrs(styles.label)}>
			Temp. (°C)
			<input {...stylex.attrs(styles.input)} type="number" min="1" max="100" step="1" value="92" />
		</label>
	</div>
	<output {...stylex.attrs(styles.ratio)}>{ratio ? `Ratio ${ratio}` : 'Enter a positive dose and water amount'}</output>
	<p {...stylex.attrs(styles.tip)}><strong>試喝小提示</strong> 先從 1:16 開始試喝，下次只改一個變因。</p>
</section>
