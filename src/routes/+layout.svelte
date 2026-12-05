<script lang="ts">
	import * as stylex from '@stylexjs/stylex';
	import '../app.css';

	let { children } = $props();

	if (import.meta.env.DEV) {
		$effect(() => {
			void import('virtual:stylex:runtime');
		});
	}

	const styles = stylex.create({
		main: {
			maxWidth: '38rem',
			marginInline: 'auto',
			padding: 'clamp(1rem, 5vw, 3rem)'
		}
	});
</script>

<svelte:head>
	{#if import.meta.env.DEV}
		<link rel="stylesheet" href="/virtual:stylex.css" />
	{/if}
</svelte:head>

<main {...stylex.attrs(styles.main)}>
	{@render children()}
</main>
