<script lang="ts">
	import { resolve } from '$app/paths';

	import * as stylex from '@stylexjs/stylex';

	const styles = stylex.create({
		title: {
			marginBlockEnd: 0,
			fontFamily: 'Georgia, serif',
			fontSize: 'clamp(2.5rem, 9vw, 5rem)',
			lineHeight: 1.1
		},
		actions: {
			display: 'grid',
			gap: '0.75rem',
			marginBlockStart: '2rem'
		},
		link: {
			display: 'grid',
			gap: '0.25rem',
			padding: '1rem 1.25rem',
			borderWidth: 1,
			borderStyle: 'solid',
			borderColor: '#b89980',
			borderRadius: '0.75rem',
			backgroundColor: '#fffdf8',
			textDecoration: 'none'
		},
		label: {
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
