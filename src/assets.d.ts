// Ambient types for the non-code files esbuild inlines at build time (see the
// `loader` map in esbuild.config.mjs). Declaring them here rather than reaching
// for `@ts-expect-error` at each import keeps the imported values typed — an
// `any`-typed import spreads through everything it touches, and Obsidian's
// review scorecard counts every such use.

// Bundled JSON (the generated templates) is imported for its runtime content
// only; type it as `unknown` and cast at the use site.
declare module '*.json' {
  const value: unknown;
  export default value;
}

// esbuild's `text` loader — the example note, inlined as a string.
declare module '*.md' {
  const value: string;
  export default value;
}

// esbuild's `dataurl` loader — a `data:font/woff2;base64,…` URL string.
declare module '*.woff2' {
  const value: string;
  export default value;
}
