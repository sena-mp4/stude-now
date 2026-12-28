export const MIN_PDF_TEXT_CHARS = 25;

export async function extractPdfText(file: File, maxPages = 40): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  try {
    const pageCount = Math.min(pdf.numPages, maxPages);
    const chunks: string[] = [];
    for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      try {
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\u00AD/g, "");
        if (text.trim()) chunks.push(text.trim());
      } finally {
        page.cleanup();
      }
    }
    return chunks.join("\n\n").trim();
  } finally {
    await loadingTask.destroy();
  }
}
