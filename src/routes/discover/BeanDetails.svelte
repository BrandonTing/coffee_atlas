<script lang="ts">
	import { sourceLabels } from '../../lib/package-photo';
	import * as stylex from '@stylexjs/stylex';
	import type { DiscoveryTurn } from '../../lib/server/ai-provider';

	let { turn }: { turn: DiscoveryTurn } = $props();

	const labels = {
		bean: '豆款', roaster: '烘豆商', descriptors: '風味詞',
		country: '國家', region: '產區', farm: '莊園',
		variety: '咖啡品種', processing: '處理方式', roast: '烘焙程度'
	};
	const topics = [
		{ title: '豆款與風味', fields: ['bean', 'roaster', 'descriptors'], note: null },
		{ title: '產地', fields: ['country', 'region', 'farm'], note: 'origin' },
		{ title: '品種', fields: ['variety'], note: 'variety' },
		{ title: '處理法', fields: ['processing'], note: 'processing' },
		{ title: '焙度', fields: ['roast'], note: 'roast' },
		{ title: '沖煮思路', fields: [], note: 'brewing' }
	] as const;

	const styles = stylex.create({
		panel: {
			backgroundColor: '#f3e6c5', color: '#2a2922', paddingInline: '0.875rem',
			marginBlockEnd: '1rem', whiteSpace: 'normal', borderRadius: '0.375rem'
		},
		row: { borderBlockEnd: '1px solid #c3b28c', paddingBlockEnd: '0.25rem' },
		title: { cursor: 'pointer', paddingBlock: '0.625rem', fontWeight: 700 },
		entry: { margin: '0 0 0.5rem', fontSize: '0.9375rem', whiteSpace: 'pre-wrap' },
		note: { color: '#344f3a' }
	});
</script>

<div {...stylex.attrs(styles.panel)}>
	{#each topics as topic}
		<details {...stylex.attrs(styles.row)}>
			<summary {...stylex.attrs(styles.title)}>{topic.title}</summary>
			{#each topic.fields as field}
				{@const claim = turn.claims[field]}
				<p {...stylex.attrs(styles.entry)}>
					{#if claim}
						<strong>{labels[field]}</strong>
						<span>{sourceLabels[claim.source]} · {claim.value}</span>
					{:else}
						{labels[field]} · 未知
					{/if}
				</p>
			{/each}
			{#if topic.note}
				<p {...stylex.attrs(styles.entry, styles.note)}>AI 推測 · {turn.rationale[topic.note]}</p>
			{/if}
		</details>
	{/each}
</div>
