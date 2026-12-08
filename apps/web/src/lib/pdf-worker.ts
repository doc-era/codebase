import { pdfjs } from "react-pdf";

/**
 * Serves the PDF.js worker from our own origin (bundled by Next) instead of a
 * third-party CDN. `pdfjs-dist` is pinned in package.json to the exact version
 * react-pdf depends on; if they drift, PDF.js fails loudly with
 * "The API version ... does not match the Worker version ...".
 */
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export { pdfjs };
