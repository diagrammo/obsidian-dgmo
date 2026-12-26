import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// #3528: renderer escaping must not be the only barrier between a diagram and
// the reader's machine. Obsidian's renderer process has Node access, so a
// handler that reached the note would be code execution. Every mount of
// renderer output sanitizes it first; these tests hand the plugin a render
// carrying a <script>, on* handlers and a javascript: link and check that none
// of them reaches the document, on each path that mounts one.

const HOSTILE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="globalThis.__pwned=1">' +
  '<script>globalThis.__pwned=1</script>' +
  '<a href="javascript:globalThis.__pwned=1"><rect width="5" height="5" onclick="globalThis.__pwned=1"/></a>' +
  '<text>kept</text>' +
  '</svg>';

const fakeRender = vi.hoisted(() => vi.fn());

vi.mock('@diagrammo/dgmo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@diagrammo/dgmo')>();
  return { ...actual, render: fakeRender };
});

const { appendBlockHtml, renderDgmo, updateDiagram } =
  await import('../src/render');

const here = dirname(fileURLToPath(import.meta.url));
const MAP = readFileSync(join(here, 'fixtures', 'map-go-ahead.dgmo'), 'utf8');
const CHART = 'bar chart\nBlack Pearl 42\nQueen Anne 37';

function expectClean(el: Element): void {
  expect(el.querySelector('script')).toBeNull();
  expect(el.innerHTML).not.toContain('__pwned');
  for (const node of Array.from(el.querySelectorAll('*'))) {
    for (const attr of Array.from(node.attributes)) {
      expect(attr.name.toLowerCase().startsWith('on')).toBe(false);
    }
  }
}

describe('mounted renderer output is sanitized first (#3528)', () => {
  beforeAll(() => {
    (globalThis as { activeDocument?: Document }).activeDocument = document;
  });

  beforeEach(() => {
    fakeRender.mockReset();
    fakeRender.mockResolvedValue({ svg: HOSTILE_SVG, diagnostics: [] });
  });

  it('appendBlockHtml strips scripts, handlers and javascript: links', () => {
    const container = document.createElement('div');
    const block = appendBlockHtml(
      container,
      `<div class="dgmo-svg" onmouseover="globalThis.__pwned=1">${HOSTILE_SVG}</div>`
    );

    expect(block).not.toBeNull();
    expect(container.querySelector('text')?.textContent).toBe('kept');
    expect(container.querySelector('a')?.hasAttribute('href')).toBe(false);
    expectClean(container);
  });

  it('a chart block mounted by renderDgmo is clean', async () => {
    const container = document.createElement('div');
    await renderDgmo(CHART, container, false, 'nord');

    expect(container.querySelector('.dgmo-svg svg')).not.toBeNull();
    expectClean(container);
  });

  it('a map block mounted by renderDgmo is clean', async () => {
    const container = document.createElement('div');
    await renderDgmo(MAP, container, false, 'nord');

    expect(container.querySelector('.dgmo-svg svg')).not.toBeNull();
    expect(container.querySelector('.dgmo-svg a')?.hasAttribute('href')).toBe(
      false
    );
    expectClean(container);
  });

  it('a live re-render by updateDiagram is clean, chart and map', async () => {
    for (const source of [CHART, MAP]) {
      const container = document.createElement('div');
      document.body.appendChild(container);
      fakeRender.mockResolvedValue({
        svg: '<svg xmlns="http://www.w3.org/2000/svg"><text>first</text></svg>',
        diagnostics: [],
      });
      await renderDgmo(source, container, false, 'nord');
      const block = container.querySelector<HTMLElement>('figure.dgmo');
      expect(block).not.toBeNull();

      fakeRender.mockResolvedValue({ svg: HOSTILE_SVG, diagnostics: [] });
      await updateDiagram(block!, source, false, 'nord');

      expect(block!.querySelector('.dgmo-svg text')?.textContent).toBe('kept');
      expectClean(container);
      container.remove();
    }
  });
});
