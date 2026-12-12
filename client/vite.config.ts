import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

// https://vite.dev/config/
export default defineConfig({
	resolve: {
		alias: {
			'#test': path.resolve(import.meta.dirname, './test'),
			'#dev': path.resolve(import.meta.dirname, './dev'),
			'@/app': path.resolve(import.meta.dirname, './src/app'),
			'@/pages': path.resolve(import.meta.dirname, './src/pages'),
			'@/layouts': path.resolve(import.meta.dirname, './src/layouts'),
			'@/widgets': path.resolve(import.meta.dirname, './src/widgets'),
			'@/features': path.resolve(import.meta.dirname, './src/features'),
			'@/entities': path.resolve(import.meta.dirname, './src/entities'),
			'@/shared': path.resolve(import.meta.dirname, './src/shared'),
			'@': path.resolve(import.meta.dirname, './src'),
		},
	},
	plugins: [
		react(),
		tailwindcss(),
		tsconfigPaths(),
		{
			name: 'bust-index-js',
			transformIndexHtml(html) {
				const version = Date.now().toString(36);
				return html.replace(
					/src="(\.?\/)?index\.js"/,
					`src="/index.js?v=${version}"`,
				);
			},
		},
	],
	server: {
		host: true,
		port: 2999,
		proxy: {
			'/api': 'http://localhost:8000',
		},
	},
	build: {
		cssMinify: 'esbuild',
		outDir: 'public',
		assetsDir: 'assets',
		manifest: true,
		rollupOptions: {
			output: {
				entryFileNames: 'index.js',
			},
		},
	},
});
