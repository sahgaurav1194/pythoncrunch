// Reads a resume file in the browser (lazy: loaded only when a file is picked). Nothing is uploaded.
// PDF: pdf.js (bundled, its own worker). DOCX: unzip word/document.xml with the browser's DecompressionStream.
// Plain text: read as is.

export async function readResume(f: File): Promise<string> {
  const name = f.name.toLowerCase();
  if (name.endsWith('.pdf') || f.type === 'application/pdf') return readPdf(await f.arrayBuffer());
  if (name.endsWith('.docx')) return readDocx(await f.arrayBuffer());
  if (name.endsWith('.doc')) throw new Error('Old .doc files cannot be read here. Save it as PDF or .docx, or paste the text.');
  return (await f.text()).slice(0, 40000);
}

async function readPdf(buf: ArrayBuffer): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, 8); i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    pages.push(tc.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join(''));
  }
  task.destroy().catch(() => {});
  return pages.join('\n').slice(0, 40000);
}

/** Minimal zip reader: finds word/document.xml through the central directory and inflates it. */
async function readDocx(buf: ArrayBuffer): Promise<string> {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('That .docx file looks damaged.');
  let p = v.getUint32(eocd + 16, true);
  const n = v.getUint16(eocd + 10, true);
  for (let k = 0; k < n; k++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comment = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
    if (name === 'word/document.xml') {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const raw = u8.subarray(start, start + size);
      const xml = method === 0 ? new TextDecoder().decode(raw)
        : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return xml.replace(/<\/w:p>|<w:br\/>|<w:tab\/>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').slice(0, 40000);
    }
    p += 46 + nameLen + extra + comment;
  }
  throw new Error('Could not find the text inside that .docx file.');
}
