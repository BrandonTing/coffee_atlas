<script lang="ts">
	let { children } = $props();
</script>

<main>
	{@render children()}
</main>

<style>
	:global(body) {
		margin: 0;
		background: #f8f4eb;
		color: #30251d;
		font-family: system-ui, sans-serif;
		line-height: 1.55;
	}

	:global(a) {
		color: #704126;
	}

	:global(a:focus-visible) {
		outline: 3px solid #704126;
		outline-offset: 4px;
	}

	main {
		max-width: 38rem;
		margin-inline: auto;
		padding: clamp(1rem, 5vw, 3rem);
	}
</style>
