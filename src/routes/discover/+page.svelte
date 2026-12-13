<script lang="ts">
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';
	import highlands from './highlands.png';

	let dose = $state<number | undefined>(15);
	let water = $state<number | undefined>(240);
	let ratio = $derived(dose && dose > 0 && water && water > 0
		? `1:${Number((water / dose).toFixed(1))}`
		: undefined);

	const styles = stylex.create({
		view: {
			maxWidth: '32.5rem',
			marginInline: 'auto',
			padding: '1.125rem',
			backgroundColor: '#1b2824',
			color: '#f8edd0',
			borderRadius: '0.75rem'
		},
		back: { color: '#ffcb78' },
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

<section {...stylex.attrs(styles.view)} aria-labelledby="discover-title">
	<a href={resolve('/')} {...stylex.attrs(styles.back)}>Back to Coffee Atlas</a>
	<figure {...stylex.attrs(styles.hero)}>
		<img src={highlands} width="196" height="80" alt="" {...stylex.attrs(styles.image)} />
		<figcaption {...stylex.attrs(styles.region)}>Sample origin · Colombia</figcaption>
	</figure>
	<h1 id="discover-title" {...stylex.attrs(styles.title)}>Discover a bean</h1>
	<p {...stylex.attrs(styles.origin)}>Autumn Ridge · Fictional sample bean · Washed · Medium roast</p>
	<p {...stylex.attrs(styles.description)}>Try adjusting this sample pour-over recipe.</p>

	<section {...stylex.attrs(styles.recipe)} aria-labelledby="recipe-title">
		<h2 id="recipe-title" {...stylex.attrs(styles.recipeTitle)}>Starting recipe</h2>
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
		<p {...stylex.attrs(styles.tip)}><strong>Why this recipe?</strong> A 1:16 ratio gives you a baseline. Taste first, then change one variable on the next brew.</p>
	</section>
</section>
