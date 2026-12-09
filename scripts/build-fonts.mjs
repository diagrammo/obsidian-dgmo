// Regenerate assets/Inter-*.woff2 from the TTF sources shipped in @diagrammo/dgmo,
// subset to Latin, Greek and Cyrillic. The four faces go into main.js as base64,
// so the full fonts cost 0.70 MB; subset they cost 0.45 MB (#2849). A character
// outside the subset falls back to the next font in the stack, per glyph.
// Run when the upstream dgmo Inter version changes:
//   node scripts/build-fonts.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
// DGMO_FONTS_DIR points at another fonts/ (a sibling dgmo checkout) when the
// installed dgmo predates a face, as the italic pair did (diagrammo/diagrammo#2679).
const srcDir =
  process.env.DGMO_FONTS_DIR ??
  join(root, 'node_modules/@diagrammo/dgmo/fonts');
const outDir = join(root, 'assets');
mkdirSync(outDir, { recursive: true });

// Inclusive code point ranges kept in every face.
const RANGES = [
  [0x0020, 0x007e], // Basic Latin
  [0x00a0, 0x024f], // Latin-1 Supplement, Latin Extended-A and -B
  [0x0370, 0x03ff], // Greek
  [0x0400, 0x04ff], // Cyrillic
  [0x2000, 0x206f], // General Punctuation
  [0x20a0, 0x20cf], // Currency Symbols
  [0x2100, 0x22ff], // Letterlike, Number Forms, Arrows, Math Operators
  [0x2500, 0x25ff], // Box Drawing, Block Elements, Geometric Shapes
];
let chars = '';
for (const [from, to] of RANGES) {
  for (let c = from; c <= to; c++) chars += String.fromCodePoint(c);
}

for (const name of [
  'Inter-Regular',
  'Inter-Bold',
  'Inter-Italic',
  'Inter-BoldItalic',
]) {
  const ttf = readFileSync(join(srcDir, `${name}.ttf`));
  const woff2 = await subsetFont(ttf, chars, { targetFormat: 'woff2' });
  writeFileSync(join(outDir, `${name}.woff2`), woff2);
  console.log(`${name}: ${ttf.length} B ttf -> ${woff2.length} B woff2`);
}

copyFileSync(
  join(srcDir, 'LICENSE-Inter.txt'),
  join(outDir, 'LICENSE-Inter.txt')
);
console.log('LICENSE-Inter.txt copied.');
