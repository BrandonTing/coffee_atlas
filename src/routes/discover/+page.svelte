<script lang="ts">
	import Conversation from './Conversation.svelte';
	import type { PageProps } from './$types';

	let revision = $state(0);
	let { data }: PageProps = $props();
</script>

<!-- A fresh load also resets the editor when explicitly reloading a stale conversation. -->
{#key data.id + revision}
	<Conversation {data} onreload={() => revision++} />
{/key}
