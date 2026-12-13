<script lang="ts">
	import { resolve } from '$app/paths';
	import highlands from './discover/highlands.png';
	import * as stylex from '@stylexjs/stylex';

	const styles = stylex.create({
		landscape: {
			display: 'block',
			width: '100%',
			height: 'auto',
			imageRendering: 'pixelated',
			borderWidth: 2,
			borderStyle: 'solid',
			borderColor: '#9ca779',
			boxSizing: 'border-box'
		},
		title: {
			margin: '0.875rem 0 0',
			fontFamily: 'Georgia, serif',
			fontSize: 'clamp(2.125rem, 8vw, 3.75rem)',
			lineHeight: 1.1
		},
		actions: {
			display: 'grid',
			gap: '0.75rem',
			marginBlockStart: '1.25rem'
		},
		link: {
			display: 'grid',
			gap: '0.25rem',
			padding: '1rem 1.25rem',
			borderWidth: 3,
			borderStyle: 'double',
			borderColor: '#6e5536',
			backgroundColor: '#f3e6c5',
			color: '#2a2922',
			boxShadow: '3px 3px #0d1814',
			textDecoration: 'none'
		},
		label: {
			fontFamily: 'monospace',
			fontSize: '1rem',
			textDecoration: {
				default: 'none',
				[stylex.when.ancestor(':hover')]: 'underline',
				[stylex.when.ancestor(':focus-visible')]: 'underline'
			}
		},
		description: {
			color: '#534235'
		}
	});
</script>

<svelte:head>
	<title>Coffee Atlas</title>
	<meta name="description" content="Discover coffee beans and keep learning with every brew." />
</svelte:head>

<img src={highlands} width="196" height="80" alt="" {...stylex.attrs(styles.landscape)} />
<h1 {...stylex.attrs(styles.title)}>Coffee Atlas</h1>
<p>Turn every cup into an experiment, and every experiment into knowledge.</p>

<nav aria-label="Get started" {...stylex.attrs(styles.actions)}>
	<a href={resolve('/discover')} {...stylex.attrs(styles.link, stylex.defaultMarker())}>
		<strong {...stylex.attrs(styles.label)}>Discover a bean</strong>
		<span {...stylex.attrs(styles.description)}>Start with a packaging photo or a description.</span>
	</a>
	<a href={resolve('/brew-journeys')} {...stylex.attrs(styles.link, stylex.defaultMarker())}>
		<strong {...stylex.attrs(styles.label)}>Continue a Brew Journey</strong>
		<span {...stylex.attrs(styles.description)}>Pick up an existing brewing experiment.</span>
	</a>
</nav>
