// Map chart-type data assets, bundled into the plugin's main.js. dgmo's
// `loadMapData()` reads these from disk via Node `fs` (CLI/SSR only) — that
// path can't work in the Obsidian renderer (the CJS bundle has no usable
// `import.meta.url`/`__dirname` near the data, and the JSON isn't shipped with
// the plugin). So we inject them by dependency injection instead, as
// `render()`'s `mapData` option.
//
// The data ships gzipped as one base64 string (vendor/map-data.gz.ts, written
// by scripts/copy-map-data.mjs), ~0.5 MB smaller than inlined JSON, which keeps
// main.js under Obsidian Sync's 5 MB file limit (#2849). It is inflated on the
// first map render, never at plugin load, and kept for the session.
import type { MapData } from '@diagrammo/dgmo/advanced';

import packed from '../../vendor/map-data.gz';

let pending: Promise<MapData> | null = null;

/** The assets dgmo's map renderer consumes (DI, as `render()`'s `mapData`). */
export function loadMapData(): Promise<MapData> {
  pending ??= inflate(packed).then((json) => JSON.parse(json) as MapData);
  return pending;
}

async function inflate(base64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const stream = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  }).pipeThrough(new DecompressionStream('gzip'));
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
