// Reads the text of a PDF in the browser with a local copy of PDF.js.
export async function readPdf(buffer) {
  const pdfjs = await import("../vendor/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdf.worker.min.mjs", import.meta.url).href;
  const doc = await pdfjs.getDocument({ data: buffer, isEvalSupported: false, useSystemFonts: true }).promise;
  const pages = [];
  for (let n = 1; n <= Math.min(doc.numPages, 80); n += 1) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    let out = "", lastY = null, lastH = 10;
    for (const item of items) {
      if (!("str" in item)) continue;
      const y = item.transform[5], h = Math.abs(item.transform[3]) || lastH;
      if (lastY !== null && Math.abs(y - lastY) > 2) out += Math.abs(y - lastY) > 1.75 * h ? "\n\n" : "\n";
      out += item.str;
      lastY = y; lastH = h;
    }
    pages.push(out);
  }
  return pages.join("\n").replace(/[ \t]+\n/g, "\n").trim();
}
