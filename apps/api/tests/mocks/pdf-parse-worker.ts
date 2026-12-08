// Stand-in for `pdf-parse/worker` in tests (see moduleNameMapper in
// jest.config.js).
//
// The real module fires an un-awaited `import('pdfjs-dist/.../pdf.worker.mjs')`
// as a side effect of being required and loads @napi-rs/canvas. Under Jest's
// CommonJS runtime that dynamic import only works with
// `--experimental-vm-modules` (a known source of memory leaks), and the canvas
// binding leaves a native handle open. No spec parses real PDFs, so the side
// effect is not needed.
export {};
