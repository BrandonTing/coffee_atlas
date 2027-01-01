<script lang="ts">
	import { onMount } from 'svelte';
	import * as stylex from '@stylexjs/stylex';
	import '@fontsource/noto-serif-tc/700.css';
	import '@fontsource/ibm-plex-mono/latin-600.css';
	import '../app.css';

	let { children } = $props();

	if (import.meta.env.DEV) {
		onMount(() => {
			void import('virtual:stylex:runtime');
		});
	}

	const styles = stylex.create({
		main: {
			maxWidth: '38rem',
			marginInline: 'auto',
			padding: 'clamp(0.875rem, 4vw, 1.125rem)',
			backgroundColor: '#1b2824',
			color: '#f8edd0',
			borderRadius: '0.75rem'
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
