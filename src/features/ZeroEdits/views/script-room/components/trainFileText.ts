// Extract plain text from a training file in the browser: .txt / .md / .pdf / .docx
// The extracted text is sent to /api/script-training, chunked on the server,
// and the relevant chunks are injected into every /api/script-brain prompt.

export async function extractTrainFileText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return extractPdfText(file);
  if (name.endsWith(".docx")) return extractDocxText(file);
  if (name.endsWith(".doc")) {
    throw new Error("Old .doc files can't be read. Open it in Word, Save As .docx (or PDF), and upload that.");
  }
  return (await file.text()).trim();
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  // Vite bundles the worker via ?url; fall back gracefully if unavailable.
  try {
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = (worker as any).default || worker;
  } catch { /* pdfjs can still run on the main thread for small files */ }
  const data = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    pages.push(content.items.map((item: any) => item.str || "").join(" "));
  }
  const text = pages.join("\n\n").replace(/[ \t]{2,}/g, " ").trim();
  if (text.length < 40) {
    throw new Error("No readable text found in this PDF — it looks like scanned images. Upload a text PDF, or paste the text in the box.");
  }
  return text;
}

// .docx = a zip holding word/document.xml. Minimal zip reader (no dependency):
// find the central directory, inflate document.xml with DecompressionStream.
async function extractDocxText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // End Of Central Directory record (search from the end)
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0 && i > bytes.length - 22 - 65536; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("That Word file looks corrupt — try re-saving it as .docx.");
  const total = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);

  let docEntry: { method: number; size: number; local: number } | null = null;
  const decoder = new TextDecoder();
  for (let n = 0; n < total; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const entryName = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    if (entryName === "word/document.xml") docEntry = { method, size, local };
    offset += 46 + nameLen + extraLen + commentLen;
  }
  if (!docEntry) throw new Error("Could not find the text inside this Word file.");

  const nameLen = view.getUint16(docEntry.local + 26, true);
  const extraLen = view.getUint16(docEntry.local + 28, true);
  const start = docEntry.local + 30 + nameLen + extraLen;
  const compressed = bytes.subarray(start, start + docEntry.size);

  let xmlBytes: Uint8Array;
  if (docEntry.method === 0) {
    xmlBytes = compressed;
  } else if (docEntry.method === 8 && typeof DecompressionStream !== "undefined") {
    const stream = new Blob([compressed as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    xmlBytes = new Uint8Array(await new Response(stream).arrayBuffer());
  } else {
    throw new Error("This browser can't unpack that Word file — paste the text instead.");
  }

  const xml = decoder.decode(xmlBytes);
  const text = xml
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .split("\n").map(l => l.trim()).filter(Boolean).join("\n")
    .trim();
  if (text.length < 20) throw new Error("That Word file seems empty.");
  return text;
}
