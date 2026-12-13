<script lang="ts">
	import { resolve } from '$app/paths';
	import * as stylex from '@stylexjs/stylex';

	const styles = stylex.create({
		title: {
			fontFamily: 'Georgia, serif',
			fontSize: 'clamp(1.75rem, 7vw, 2.5rem)',
			lineHeight: 1.1,
			margin: '1rem 0'
		},
		journal: {
			backgroundColor: '#f3e6c5',
			color: '#2a2922',
			borderWidth: 3,
			borderStyle: 'double',
			borderColor: '#6e5536',
			boxShadow: '3px 3px #0d1814',
			padding: '0.875rem'
		},
		label: {
			fontFamily: 'monospace',
			fontSize: '0.9375rem',
			letterSpacing: '0.09em',
			textTransform: 'uppercase',
			margin: '0 0 0.5rem'
		},
		message: { margin: 0 }
	});
</script>

<svelte:head>
	<title>Continue a Brew Journey · Coffee Atlas</title>
</svelte:head>

<a href={resolve('/')}>Back to Coffee Atlas</a>
<h1 {...stylex.attrs(styles.title)}>Continue a Brew Journey</h1>
<section {...stylex.attrs(styles.journal)} aria-labelledby="journal-title">
	<h2 id="journal-title" {...stylex.attrs(styles.label)}>Brew journal</h2>
	<p {...stylex.attrs(styles.message)}>In a future update, you’ll be able to pick up a brewing experiment here.</p>
</section>
