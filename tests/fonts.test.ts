import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The woff2 imports are data URLs at build time; any string will do here.
vi.mock('../assets/Inter-Regular.woff2', () => ({ default: 'regular' }));
vi.mock('../assets/Inter-Bold.woff2', () => ({ default: 'bold' }));
vi.mock('../assets/Inter-Italic.woff2', () => ({ default: 'italic' }));
vi.mock('../assets/Inter-BoldItalic.woff2', () => ({
  default: 'bold-italic',
}));

interface Made {
  source: string;
  weight: string;
  style: string;
  loaded: boolean;
}

const made: Made[] = [];
const added = new Set<unknown>();

class FakeFontFace {
  rec: Made;
  constructor(
    _family: string,
    source: string,
    d: { weight: string; style: string }
  ) {
    this.rec = { source, weight: d.weight, style: d.style, loaded: false };
    made.push(this.rec);
  }
  load(): Promise<this> {
    this.rec.loaded = true;
    return Promise.resolve(this);
  }
}

beforeEach(() => {
  made.length = 0;
  added.clear();
  vi.stubGlobal('FontFace', FakeFontFace);
  vi.stubGlobal('activeDocument', {
    fonts: {
      add: (f: unknown) => added.add(f),
      delete: (f: unknown) => added.delete(f),
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('ensureInterFonts', () => {
  it('registers real italic faces beside the upright ones (diagrammo/diagrammo#2679)', async () => {
    const { ensureInterFonts, removeInterFonts } =
      await import('../src/render/fonts');
    await ensureInterFonts();
    expect(made.map((f) => `${f.style} ${f.weight}`).sort()).toEqual([
      'italic 400',
      'italic 700',
      'normal 400',
      'normal 700',
    ]);
    expect(added.size).toBe(4);
    // Upright faces are awaited before the first render; italic ones are
    // left for the browser to decode when a diagram asks for italic.
    expect(made.filter((f) => f.loaded).map((f) => f.style)).toEqual([
      'normal',
      'normal',
    ]);
    removeInterFonts();
    expect(added.size).toBe(0);
  });
});
