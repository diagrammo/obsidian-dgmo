import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
const { scripts } = JSON.parse(read('package.json')) as {
  scripts: Record<string, string>;
};

/**
 * `gen:assets` rewrites three tracked files from sibling repos. Run at install
 * time it left the main checkout dirty and blocked the next pull
 * (diagrammo/diagrammo#3261, pinned by diagrammo/diagrammo#3630).
 */
describe('install-time generation', () => {
  it('runs only gen:map-data on postinstall', () => {
    expect(scripts['postinstall']).toBe('npm run gen:map-data');
  });

  it('keeps gen:map-data to the one generator with untracked output', () => {
    expect(scripts['gen:map-data']).toBe('node scripts/copy-map-data.mjs');
  });

  it('keeps all four generators in gen:assets', () => {
    const chain = scripts['gen:assets'].split('&&').map((s) => s.trim());
    expect(chain).toEqual(
      expect.arrayContaining([
        'node scripts/copy-map-data.mjs',
        'node scripts/copy-example-note.mjs',
        'node scripts/build-templates.mjs',
        'node scripts/build-styles.mjs',
      ])
    );
  });
});
