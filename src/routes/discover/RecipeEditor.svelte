<script lang="ts">
	import * as stylex from '@stylexjs/stylex';
	import { onMount } from 'svelte';
	import { equipment, levels, ranges } from '../../lib/recipe';
	import type { Discovery } from './discovery.svelte';

	let { discovery }: { discovery: Discovery } = $props();
	const draft = $derived(discovery.recipe);
	const plan = $derived(draft.plan);
	const claims = $derived(discovery.turns.at(-1)?.claims);
	onMount(() => { void draft.loadDefaults(); });
	let turns = $state<number>();
	let numbers = $state<number>();
	let clicks = $state<number>();
	const validSetting = $derived([turns, numbers, clicks].every(value =>
		value !== undefined && Number.isSafeInteger(value) && value >= 0) && clicks! < equipment.stepsPerNumber);
	function adjust(delta: number) {
		if (!validSetting) return;
		const steps = numbers! * equipment.stepsPerNumber + clicks! + delta;
		if (steps < 0) return;
		numbers = Math.floor(steps / equipment.stepsPerNumber);
		clicks = steps % equipment.stepsPerNumber;
		plan.grind = `${turns}圈 + ${numbers}數字 + ${clicks}小格`;
		draft.pin('grind');
	}
	let sheet: HTMLDialogElement;
	const levelNames = { A: '粉床快露出', B: '剩四分之一', C: '剩一半', D: '保持高水位' };
	function ratio(input: number) {
		return plan.dose > 0 && input > 0 ? '1:' + Number((input / plan.dose).toFixed(2)) : '—';
	}

	const styles = stylex.create({
		dock: { position: 'sticky', bottom: 'max(0.5rem, env(safe-area-inset-bottom))', zIndex: 1 },
		button: {
			minHeight: 44, paddingBlock: '0.5rem', paddingInline: '0.75rem', fontWeight: 700,
			cursor: 'pointer', backgroundColor: '#344f3a', color: '#fff5dc', borderWidth: 0, borderRadius: 6
		},
		row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
		open: {
			width: '100%', fontSize: '1rem', color: '#25372a', backgroundColor: '#f3e6c5',
			borderWidth: 2, borderStyle: 'solid', borderColor: '#9ca779', boxShadow: '0 3px #0d1814'
		},
		measurement: { fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '0.875rem' },
		sheet: {
			boxSizing: 'border-box', width: 'min(100%, 38rem)', maxWidth: '100%', maxHeight: '86dvh',
			marginInline: 'auto', marginTop: 'auto', marginBottom: 0, borderWidth: 0,
			borderTopLeftRadius: 16, borderTopRightRadius: 16, color: '#2a2922', backgroundColor: '#f3e6c5',
			paddingTop: 0, paddingInline: '1rem', paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
			overscrollBehavior: 'contain', overflowWrap: 'anywhere',
			'::backdrop': { backgroundColor: '#0d18149c' }
		},
		header: {
			position: 'sticky', top: 0, backgroundColor: '#f3e6c5', paddingBlock: 12,
			borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#847050'
		},
		title: { fontSize: '1.125rem', margin: 0 },
		section: { marginTop: '1.25rem' },
		fields: { borderWidth: 0, minWidth: 0, padding: 0, margin: 0 },
		grid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 },
		wide: { gridColumn: 'span 2' },
		label: { display: 'block', fontSize: '0.875rem', marginBlock: '0.5rem' },
		input: {
			boxSizing: 'border-box', width: '100%', fontSize: '1rem', padding: 6, minHeight: 44,
			backgroundColor: '#fff5dc', color: 'inherit', borderWidth: 1, borderStyle: 'solid',
			borderColor: '#847050', borderRadius: 4
		},
		text: { resize: 'vertical' },
		retained: { boxShadow: 'inset 3px 0 #50714c' },
		readonly: { backgroundColor: '#e6dab9' },
		output: { display: 'block', color: '#344f3a' },
		stage: { borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: '#b5a381', paddingBlock: '0.5rem' },
		alert: { color: '#8f271b', fontWeight: 'bold' }
	});

	function field(retained: boolean, readonly = false) {
		return {
			...stylex.attrs(styles.input, readonly && styles.readonly, retained && styles.retained),
			'aria-description': retained ? '依你的設定保留' : undefined
		};
	}
</script>

<div {...stylex.attrs(styles.dock)} lang="zh-TW">
	<button {...stylex.attrs(styles.button, styles.row, styles.open)} onclick={() => sheet.showModal()} aria-haspopup="dialog">
		<strong>{draft.proposed || draft.edited ? '目前配方' : '手動建立配方'}</strong>
		{#if draft.proposed || draft.edited}
			<span {...stylex.attrs(styles.measurement)}>{plan.dose ?? '—'} g · {plan.ice > 0 ? '冰沖' : '熱沖'} · {ratio(plan.water)}</span>
		{/if}
		<span {...stylex.attrs(styles.measurement)} aria-hidden="true">⌃</span>
	</button>
</div>

<dialog {...stylex.attrs(styles.sheet)} bind:this={sheet} lang="zh-TW" aria-labelledby="recipe-title">
	<header {...stylex.attrs(styles.row, styles.header)}>
		<h2 {...stylex.attrs(styles.title)} id="recipe-title">{draft.edited ? '配方已修改' : draft.proposed ? 'AI 建議配方' : '手動配方範例'}</h2>
		<button {...stylex.attrs(styles.button)} onclick={() => sheet.close()}>收合配方</button>
	</header>
	{#if claims}
		<p>{[claims.bean, claims.country, claims.variety, claims.processing, claims.roast]
			.map(item => item && (item.source === 'label' ? '包裝標示（轉述）' : '你的描述') + ' · ' + item.value).filter(Boolean).join(' · ') || '豆款未明'}</p>
	{/if}
	<fieldset {...stylex.attrs(styles.fields)} disabled={discovery.pending}>
		<label {...stylex.attrs(styles.label)}>{draft.edited && plan.reason === draft.previous?.reason ? '原配方思路' : '配方思路'}<textarea {...stylex.attrs(styles.input, styles.text)} oninput={() => draft.edited = true} rows="3" maxlength="6000" bind:value={plan.reason}></textarea></label>
		<div {...stylex.attrs(styles.grid)}>
			<label {...stylex.attrs(styles.label)}>粉量 (g)<input {...field(draft.fixed.fields.includes('dose'))} type="number" step="0.1" oninput={() => draft.pin('dose')} bind:value={plan.dose} /></label>
			<label {...stylex.attrs(styles.label)}>熱水量 (g)<input {...field(draft.fixed.fields.includes('water'))} type="number" bind:value={() => plan.water, value => draft.setWater(value)} /></label>
			<label {...stylex.attrs(styles.label)}>冰量 (g)<input {...field(draft.fixed.fields.includes('ice'))} type="number" oninput={() => draft.pin('ice')} bind:value={plan.ice} /></label>
		</div>
		<output {...stylex.attrs(styles.measurement, styles.output)}>熱水粉水比 {ratio(plan.water)} · 總投入比 {ratio(plan.water + plan.ice)}</output>
		<small {...stylex.attrs(styles.label)}>冰量填 0 即為熱沖。投入量不等於實際飲品重量。</small>
		<div {...stylex.attrs(styles.grid)}>
			<label {...stylex.attrs(styles.label)}>水溫 (°C)<input {...field(draft.fixed.fields.includes('temperature'))} type="number" oninput={() => draft.pin('temperature')} bind:value={plan.temperature} /></label>
			<label {...stylex.attrs(styles.label, styles.wide)}>研磨度<input {...field(draft.fixed.fields.includes('grind'))} oninput={() => draft.pin('grind')} bind:value={plan.grind} maxlength="500" /></label>
		</div>
		<details>
			<summary>1Zpresso 刻度試算</summary>
			<small {...stylex.attrs(styles.label)}>從閉合讀數 {equipment.closure} 往粗計算，順時針變細。暫按每數字 {equipment.stepsPerNumber} 小格，型號及每圈格數待實機確認。僅供同圈試算，跨圈請手動重填。</small>
			<div {...stylex.attrs(styles.grid)}>
				<label {...stylex.attrs(styles.label)}>圈數<input {...stylex.attrs(styles.input)} type="number" bind:value={turns} /></label>
				<label {...stylex.attrs(styles.label)}>數字格<input {...stylex.attrs(styles.input)} type="number" bind:value={numbers} /></label>
				<label {...stylex.attrs(styles.label)}>小格數<input {...stylex.attrs(styles.input)} type="number" bind:value={clicks} /></label>
			</div>
			<button {...stylex.attrs(styles.button)} disabled={!validSetting || (!numbers && !clicks)} onclick={() => adjust(-1)}>細一格</button>
			<button {...stylex.attrs(styles.button)} disabled={!validSetting} onclick={() => adjust(0)}>套用刻度</button>
			<button {...stylex.attrs(styles.button)} disabled={!validSetting} onclick={() => adjust(1)}>粗一格</button>
		</details>
		<label {...stylex.attrs(styles.label)}>濾杯<input {...stylex.attrs(styles.input)} maxlength="120" placeholder="尚未指定" bind:value={draft.preferences.dripper} /></label>
		<label {...stylex.attrs(styles.label)}>風味目標<input {...stylex.attrs(styles.input)} maxlength="120" placeholder="先探索豆子特色" bind:value={draft.preferences.flavor} /></label>
		<button {...stylex.attrs(styles.button)} disabled={!!draft.issue} onclick={() => draft.saveDefaults()}>儲存為此裝置預設</button>
		<small {...stylex.attrs(styles.label)} role="status">{draft.storageNotice || '只儲存粉量、冰熱偏好、濾杯和風味目標。'}</small>
		<h3 {...stylex.attrs(styles.title, styles.section)}>注水步驟</h3>
		<small {...stylex.attrs(styles.label)}>依水位開始下一段。繞圈範圍以粉床半徑為準。</small>
		{#each plan.stages as stage, i}
			{@const last = i === plan.stages.length - 1}
			{@const retained = draft.fixed.stages[i] ?? []}
			<div {...stylex.attrs(styles.stage)}>
				<div {...stylex.attrs(styles.grid)}>
					<label {...stylex.attrs(styles.label)}>{i ? `第 ${i} 段` : '悶蒸'}累計 (g)
						<input {...field(retained.includes('target'), last)} type="number" readonly={last} oninput={() => draft.pinStage(i, 'target')} bind:value={stage.target} />
					</label>
					<label {...stylex.attrs(styles.label)}>範圍<select {...field(retained.includes('range'))} oninput={() => draft.pinStage(i, 'range')} bind:value={stage.range}>
						{#each ranges as range}<option value={range}>{range}%</option>{/each}
					</select></label>
					{#if i === 0}
						<label {...stylex.attrs(styles.label)}>悶蒸秒數<input {...field(draft.fixed.fields.includes('bloomSeconds'))} type="number" oninput={() => draft.pin('bloomSeconds')} bind:value={plan.bloomSeconds} /></label>
					{:else}
						<label {...stylex.attrs(styles.label)}>起始水位<select {...field(retained.includes('level'))} oninput={() => draft.pinStage(i, 'level')} bind:value={stage.level}>
							{#each levels as code}<option value={code}>{code} {levelNames[code]}</option>{/each}
						</select></label>
					{/if}
				</div>
				<label {...stylex.attrs(styles.label)}>擾動方式<input {...field(retained.includes('agitation'))} oninput={() => draft.pinStage(i, 'agitation')} bind:value={stage.agitation} maxlength="500" /></label>
				{#if i && !last}
					<button {...stylex.attrs(styles.button)} onclick={() => draft.removePour(i)}>移除第 {i} 段</button>
				{/if}
			</div>
		{/each}
		<button {...stylex.attrs(styles.button)} disabled={plan.stages.length >= 10} onclick={() => draft.addPour()}>＋ 增加一段注水</button>
		<h3 {...stylex.attrs(styles.title, styles.section)}>預計滴完時間</h3>
		<div {...stylex.attrs(styles.grid)}>
			<label {...stylex.attrs(styles.label)}>最短 (秒)<input {...field(draft.fixed.fields.includes('minSeconds'))} type="number" oninput={() => draft.pin('minSeconds')} bind:value={plan.minSeconds} /></label>
			<label {...stylex.attrs(styles.label)}>最長 (秒)<input {...field(draft.fixed.fields.includes('maxSeconds'))} type="number" oninput={() => draft.pin('maxSeconds')} bind:value={plan.maxSeconds} /></label>
		</div>
	</fieldset>
	{#if draft.issue}<p {...stylex.attrs(styles.alert)} role="alert">{draft.issue}</p>{/if}
	{#if discovery.error}<p {...stylex.attrs(styles.alert)} role="alert">{discovery.error}</p>{/if}
	{#if discovery.composing}<p>對話框有草稿，收合配方後可一起送出。</p>{/if}
	<button {...stylex.attrs(styles.button)} disabled={discovery.pending || discovery.composing || !!draft.issue}
		onclick={() => discovery.revise()}>{discovery.pending ? '調整中…' : '請 AI 調整配方'}</button>
</dialog>
