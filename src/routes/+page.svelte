<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Coffee Atlas</title>
	<meta name="description" content="Discover coffee beans and keep learning with every brew." />
</svelte:head>

<h1>Coffee Atlas</h1>
<p>Turn every cup into an experiment, and every experiment into knowledge.</p>

<nav aria-label="Get started">
	<a href={resolve('/discover')}>
		<strong>Discover a bean</strong>
		<span>Start with a packaging photo or a description.</span>
	</a>
	<a href={resolve('/brew-journeys')}>
		<strong>Continue a Brew Journey</strong>
		<span>Pick up an existing brewing experiment.</span>
	</a>
</nav>

<style>
	h1 {
		margin-block-end: 0;
		font-family: Georgia, serif;
		font-size: clamp(2.5rem, 9vw, 5rem);
		line-height: 1.1;
	}

	nav {
		display: grid;
		gap: 0.75rem;
		margin-block-start: 2rem;
	}

	a {
		display: grid;
		gap: 0.25rem;
		padding: 1rem 1.25rem;
		border: 1px solid #b89980;
		border-radius: 0.75rem;
		background: #fffdf8;
		text-decoration: none;
	}

	a:hover strong,
	a:focus-visible strong {
		text-decoration: underline;
	}

	span {
		color: #534235;
	}
</style>
