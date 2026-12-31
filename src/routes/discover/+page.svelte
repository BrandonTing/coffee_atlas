<script lang="ts">
	import { discover } from './discover.remote';
	import type { Turn } from '../../lib/server/ai-provider';
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';
	import highlands from './highlands.png';

	let turns = $state<Turn[]>([]);
	const history = $derived(turns.length <= 12 ? turns : [turns[0], ...turns.slice(-11)]);
	const draft = $derived(discover.fields.message.value() ?? '');
	const pending = $derived(discover.pending > 0);
	let error = $state('');

	let dose = $state<number | undefined>(15);
	let water = $state<number | undefined>(240);
	let ratio = $derived(dose && dose > 0 && water && water > 0
		? `1:${Number((water / dose).toFixed(1))}`
		: undefined);

	const conversation = discover.enhance(async (form) => {
		if (form.pending > 1) return;
		error = '';
		try {
			if (!(await form.submit()) || !form.result) {
				error = '請確認對話內容，並輸入 1 到 2000 字。';
			} else if ('error' in form.result) {
				error = form.result.error;
			} else {
				turns.push(form.result.turn);
				form.fields.message.set('');
			}
		} catch {
			error = '連線中斷，請再試一次。';
		}
	});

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
			color: '#2a2922',
			fontSize: '1rem'
		},
		ratio: { display: 'block', color: '#344f3a', fontFamily: 'monospace', fontWeight: 700, marginBlockStart: '0.75rem' },
		tip: { margin: '0.625rem 0 0', fontSize: '0.8125rem' }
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
	<form {...conversation}>
		<input {...discover.fields.history.as('hidden', JSON.stringify(history))} />
		<label {...stylex.attrs(styles.label)}>
			咖啡豆描述或問題
			<textarea {...stylex.attrs(styles.input)} {...discover.fields.message.as('text')} rows="3" required maxlength="2000"
				placeholder={turns.length ? '想再問點什麼？' : '例如：肯亞 SL34，包裝寫著 honey and black tea'}
				readonly={pending}></textarea>
		</label>
		{#if error}<p role="alert">{error}</p>{/if}
		<button {...stylex.attrs(styles.send)} disabled={pending || !draft.trim()}>
			{pending ? '正在整理…' : error ? '重試' : '送出'}
		</button>
	</form>
</section>
<section {...stylex.attrs(styles.recipe)} lang="zh-TW" aria-labelledby="recipe-title">
	<h2 id="recipe-title" {...stylex.attrs(styles.recipeTitle)}>手動試算 · 範例</h2>
	<div {...stylex.attrs(styles.fields)}>
		<label {...stylex.attrs(styles.label)}>
			粉量 (g)
			<input {...stylex.attrs(styles.input)} type="number" min="1" step="0.1" bind:value={dose} />
		</label>
		<label {...stylex.attrs(styles.label)}>
			水量 (g)
			<input {...stylex.attrs(styles.input)} type="number" min="1" step="1" bind:value={water} />
		</label>
		<label {...stylex.attrs(styles.label)}>
			水溫 (°C)
			<input {...stylex.attrs(styles.input)} type="number" min="1" max="100" step="1" value="92" />
		</label>
	</div>
	<output {...stylex.attrs(styles.ratio)}>{ratio ? `粉水比 ${ratio}` : '請輸入大於零的粉量與水量'}</output>
	<p {...stylex.attrs(styles.tip)}><strong>試喝小提示</strong> 先從 1:16 開始試喝，下次只改一個變因，比較容易看出是什麼影響了風味。</p>
</section>
