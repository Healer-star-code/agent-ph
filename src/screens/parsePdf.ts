// Native fallback: PDF parsing is web-only. On native, PDFs are handled by the
// server upload pipeline (port 3001 -> AI pdf skill). This file exists so that
// Metro never bundles pdfjs-dist (whose internal `await import(...)` breaks
// Hermes compilation) into the Android/iOS bundle. The web implementation
// lives in parsePdf.web.ts and is resolved only on web.
export async function parsePdf(_arrayBuffer: ArrayBuffer): Promise<string> {
  throw new Error('PDF parsing is web-only; the server handles PDFs on native')
}
