import esbuild from 'esbuild';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const isWatch = process.argv.includes('--watch');
// Obsidian Sync Standard refuses files of 5 MB or more
// (https://obsidian.md/help/sync/plans). The gate sits 0.2 MB below that, so
// growth fails CI before it reaches a user's Sync (#2849).
const SYNC_LIMIT_BYTES = 5_000_000;
const MAX_MAIN_JS_BYTES = 4_800_000;

/** @type {import('esbuild').BuildOptions} */
const config = {
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'main.js',
  // dgmo's Node-only seams (the map data loader, render.ts jsdom) lazily
  // import node builtins. Obsidian runs in Electron, which provides them at
  // runtime, so we leave them external rather than trying to bundle them for
  // the browser platform. Without this the map chart type's `fs/promises`,
  // `url`, and `path` imports fail to resolve at build time.
  external: [
    'obsidian',
    'electron',
    '@codemirror/*',
    '@lezer/*',
    'jsdom',
    'node:*',
    'fs',
    'fs/promises',
    'path',
    'url',
  ],
  format: 'cjs',
  target: 'es2020',
  platform: 'browser',
  // Keep the release bundle under 5 MB. At 5 MB and above, Obsidian Sync's
  // Standard plan refuses the file, so a paying user cannot get the plugin onto
  // their other devices. Full minification, as Obsidian's own sample plugin
  // does in production (`minify: prod`). Not in watch mode, where the inline
  // sourcemap is the point. 6.17 MB → 4.73 MB on 2026-12-09 (#2848).
  minify: !isWatch,
  sourcemap: isWatch ? 'inline' : false,
  logLevel: 'info',
  treeShaking: true,
  absWorkingDir: __dirname,
  loader: {
    '.woff2': 'dataurl',
    '.md': 'text',
  },
};

if (isWatch) {
  const ctx = await esbuild.context(config);
  await ctx.watch();
  console.log('Watching for changes...');
} else {
  await esbuild.build(config);
  // Fail the build — and with it CI and release.yml — on a bundle Sync
  // Standard would refuse. Four releases shipped over before this (#2848).
  const { statSync } = await import('fs');
  const size = statSync(`${__dirname}/main.js`).size;
  if (size >= MAX_MAIN_JS_BYTES) {
    console.error(
      `main.js is ${(size / 1e6).toFixed(2)} MB, over the ${MAX_MAIN_JS_BYTES / 1e6} MB gate (MAX_MAIN_JS_BYTES). Obsidian Sync Standard refuses files of ${SYNC_LIMIT_BYTES / 1e6} MB or more.`
    );
    process.exit(1);
  }
}
