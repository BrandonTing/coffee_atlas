<script lang="ts">
	import { onMount } from 'svelte';
	import { equipment, levels, ranges } from '../../lib/recipe';
	import type { Discovery } from './discovery.svelte';

	let { discovery }: { discovery: Discovery } = $props();
	const draft = $derived(discovery.recipe);
	const plan = $derived(draft.plan);
	const claims = $derived(discovery.turns.at(-1)?.claims);
	onMount(() => { void draft.loadDefaults(); });
	const names = {
		dose: '粉量', water: '熱水量', ice: '冰量', temperature: '水溫', grind: '研磨度',
		bloomSeconds: '悶蒸時間', minSeconds: '最短時間', maxSeconds: '最長時間', pours: '注水段數'
	};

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
</script>

<div class="dock" lang="zh-TW">
	<button class="open" onclick={() => sheet.showModal()} aria-haspopup="dialog">
		<strong>{draft.proposed || draft.edited ? '目前配方' : '手動建立配方'}</strong>
		{#if draft.proposed || draft.edited}
			<span>{plan.dose ?? '—'} g · {plan.ice > 0 ? '冰沖' : '熱沖'} · {ratio(plan.water)}</span>
		{/if}
		<span aria-hidden="true">⌃</span>
	</button>
</div>

<dialog bind:this={sheet} lang="zh-TW" aria-labelledby="recipe-title">
	<header>
		<h2 id="recipe-title">{draft.edited ? '配方已修改' : draft.proposed ? 'AI 建議配方' : '手動配方範例'}</h2>
		<button onclick={() => sheet.close()}>收合配方</button>
	</header>
	{#if claims}
		<p>{[claims.bean, claims.country, claims.variety, claims.processing, claims.roast]
			.map(item => item && (item.source === 'label' ? '包裝標示（轉述）' : '你的描述') + ' · ' + item.value).filter(Boolean).join(' · ') || '豆款未明'}</p>
	{/if}
	<fieldset disabled={discovery.pending} oninput={() => draft.edited = true}>
		{#if draft.fixed.fields.length}
			<small>固定參數：{draft.fixed.fields.map(key => names[key]).join('、')}{draft.fixed.stages.some(keys => keys.length) ? '、已修改的注水細節' : ''}。如要用對話更改，請先解除固定。</small>
			<button onclick={() => draft.release()}>解除固定</button>
		{/if}
		<label>配方思路<textarea rows="3" maxlength="6000" bind:value={plan.reason}></textarea></label>
		<div class="grid">
			<label>粉量 (g)<input type="number" step="0.1" oninput={() => draft.pin('dose')} bind:value={plan.dose} /></label>
			<label>熱水量 (g)<input type="number" bind:value={() => plan.water, value => draft.setWater(value)} /></label>
			<label>冰量 (g)<input type="number" oninput={() => draft.pin('ice')} bind:value={plan.ice} /></label>
		</div>
		<output>熱水粉水比 {ratio(plan.water)} · 總投入比 {ratio(plan.water + plan.ice)}</output>
		<small>冰量填 0 即為熱沖。投入量不等於實際飲品重量。</small>
		<div class="grid">
			<label>水溫 (°C)<input type="number" oninput={() => draft.pin('temperature')} bind:value={plan.temperature} /></label>
			<label class="wide">研磨度<input oninput={() => draft.pin('grind')} bind:value={plan.grind} maxlength="500" /></label>
		</div>
		<details>
			<summary>1Zpresso 刻度試算</summary>
			<small>從閉合讀數 {equipment.closure} 往粗計算，順時針變細。暫按每數字 {equipment.stepsPerNumber} 小格，型號及每圈格數待實機確認。僅供同圈試算，跨圈請手動重填。</small>
			<div class="grid">
				<label>圈數<input type="number" bind:value={turns} /></label>
				<label>數字格<input type="number" bind:value={numbers} /></label>
				<label>小格數<input type="number" bind:value={clicks} /></label>
			</div>
			<button disabled={!validSetting || (!numbers && !clicks)} onclick={() => adjust(-1)}>細一格</button>
			<button disabled={!validSetting} onclick={() => adjust(0)}>套用刻度</button>
			<button disabled={!validSetting} onclick={() => adjust(1)}>粗一格</button>
		</details>
		<label>濾杯<input maxlength="120" placeholder="尚未指定" bind:value={draft.preferences.dripper} /></label>
		<label>風味目標<input maxlength="120" placeholder="先探索豆子特色" bind:value={draft.preferences.flavor} /></label>
		<button disabled={!!draft.issue} onclick={() => draft.saveDefaults()}>儲存為此裝置預設</button>
		<small role="status">{draft.storageNotice || '只儲存粉量、冰熱偏好、濾杯和風味目標。'}</small>
		<h3>注水步驟</h3>
		<small>依水位開始下一段。繞圈範圍以粉床半徑為準。</small>
		{#each plan.stages as stage, i}
			{@const last = i === plan.stages.length - 1}
			<div class="stage">
				<div class="grid">
					<label>{i ? `第 ${i} 段` : '悶蒸'}累計 (g)
						<input type="number" readonly={last} oninput={() => draft.pinStage(i, 'target')} bind:value={stage.target} />
					</label>
					<label>範圍<select oninput={() => draft.pinStage(i, 'range')} bind:value={stage.range}>
						{#each ranges as range}<option value={range}>{range}%</option>{/each}
					</select></label>
					{#if i === 0}
						<label>悶蒸秒數<input type="number" oninput={() => draft.pin('bloomSeconds')} bind:value={plan.bloomSeconds} /></label>
					{:else}
						<label>起始水位<select oninput={() => draft.pinStage(i, 'level')} bind:value={stage.level}>
							{#each levels as code}<option value={code}>{code} {levelNames[code]}</option>{/each}
						</select></label>
					{/if}
				</div>
				<label>擾動方式<input oninput={() => draft.pinStage(i, 'agitation')} bind:value={stage.agitation} maxlength="500" /></label>
				{#if i && !last}
					<button onclick={() => draft.removePour(i)}>移除第 {i} 段</button>
				{/if}
			</div>
		{/each}
		<button disabled={plan.stages.length >= 10} onclick={() => draft.addPour()}>＋ 增加一段注水</button>
		<h3>預計滴完時間</h3>
		<div class="grid">
			<label>最短 (秒)<input type="number" oninput={() => draft.pin('minSeconds')} bind:value={plan.minSeconds} /></label>
			<label>最長 (秒)<input type="number" oninput={() => draft.pin('maxSeconds')} bind:value={plan.maxSeconds} /></label>
		</div>
	</fieldset>
	{#if draft.issue}<p role="alert">{draft.issue}</p>{/if}
	{#if discovery.error}<p role="alert">{discovery.error}</p>{/if}
	{#if discovery.composing}<p>對話框有草稿，收合配方後可一起送出。</p>{/if}
	<button disabled={discovery.pending || discovery.composing || !!draft.issue}
		onclick={() => discovery.revise()}>{discovery.pending ? '調整中…' : '請 AI 調整配方'}</button>
</dialog>

<style>
	.dock { position: sticky; bottom: max(0.5rem, env(safe-area-inset-bottom)); z-index: 1; }
	button { min-height: 44px; padding: 0.5rem 0.75rem; font-weight: 700; cursor: pointer; background: #344f3a; color: #fff5dc; border: none; border-radius: 6px; }
	.open, header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.open { width: 100%; font-size: 1rem; color: #25372a; background: #f3e6c5; border: 2px solid #9ca779; box-shadow: 0 3px #0d1814; }
	.open span, output { font: 600 0.875rem var(--font-mono); }
	dialog { box-sizing: border-box; width: min(100%, 38rem); max-width: 100%; max-height: 86dvh; margin: auto auto 0; border: 0; border-radius: 16px 16px 0 0; color: #2a2922; background: #f3e6c5; padding: 0 1rem calc(1.5rem + env(safe-area-inset-bottom)); overscroll-behavior: contain; overflow-wrap: anywhere; }
	dialog::backdrop { background: #0d18149c; }
	:global(body:has(dialog[open])) { overflow: hidden; }
	header { position: sticky; top: 0; background: #f3e6c5; padding: 12px 0; border-bottom: 1px solid #847050; }
	h2, h3 { font-size: 1.125rem; margin: 0; }
	h3 { margin-top: 1.25rem; }
	fieldset { border: 0; min-width: 0; padding: 0; margin: 0; }
	.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.wide { grid-column: span 2; }
	label, small { display: block; font-size: 0.875rem; margin-block: 0.5rem; }
	input, select, textarea { box-sizing: border-box; width: 100%; font-size: 1rem; padding: 6px; min-height: 44px; background: #fff5dc; color: inherit; border: 1px solid #847050; border-radius: 4px; }
	textarea { resize: vertical; }
	input[type=number] { font-family: var(--font-mono); }
	input:read-only { background: #e6dab9; }
	output { display: block; color: #344f3a; }
	.stage { border-top: 1px solid #b5a381; padding-block: 0.5rem; }
	[role=alert] { color: #8f271b; font-weight: bold; }
</style>
