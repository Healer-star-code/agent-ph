// Web-only PDF text extraction via pdfjs-dist. This file is resolved only on
// web (Metro platform extension .web.ts). pdfjs-dist is web-oriented and its
// internal `await import(/*webpackIgnore: true*/ ...)` breaks Hermes
// compilation on native, so it must never be bundled into Android/iOS.
export async function parsePdf(arrayBuffer: ArrayBuffer): Promise<string> {
  const pdfjsLib: any = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  let text = ''
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    text += content.items.map((item: any) => item.str).join(' ') + '\n\n'
  }
  return text.trim()
}
