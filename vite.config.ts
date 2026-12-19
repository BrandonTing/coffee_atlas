import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import stylex from '@stylexjs/unplugin';
import { defineConfig } from 'vite-plus';

export default defineConfig({
	plugins: [
		sveltekit(process.env.ATLAS_ALCHEMY === '1' ? {} : { adapter: adapter() }),
		{
			...stylex.vite({ useCSSLayers: true }),
			// StyleX processes the JavaScript emitted by the Svelte compiler.
			enforce: undefined,
			// The root layout loads the development stylesheet and HMR client.
			transformIndexHtml: undefined
		}
	]
});
