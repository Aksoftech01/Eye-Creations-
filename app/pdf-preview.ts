export async function flatten(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf-worker.js";
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    disableFontFace: true,
    maxImageSize: 24000000,
    enableXfa: false,
    useWasm: false,
  });
  try {
    const doc = await task.promise;
    if (
      doc.numPages !== 1 ||
      (await doc.getJSActions()) ||
      (await doc.getAttachments())
    )
      throw Error();
    const page = await doc.getPage(1),
      v = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 1800 / Math.max(v.width, v.height),
    });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({
      canvas,
      viewport,
      annotationMode: pdf.AnnotationMode.DISABLE,
    }).promise;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) throw Error();
    return new File([blob], "preview.jpg", { type: "image/jpeg" });
  } finally {
    await task.destroy();
  }
}
