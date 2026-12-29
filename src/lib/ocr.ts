/** Reads the text in a photo, in the browser. The reader is downloaded on first use; the photo is never uploaded. */
export async function readImageText(file: File, onProgress: (fraction: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", undefined, { logger: (m) => m.status === "recognizing text" && onProgress(m.progress) });
  try {
    return (await worker.recognize(await shrink(file))).data.text;
  } finally {
    await worker.terminate();
  }
}

/** Phone photos are far larger than the reader needs, and full size makes it slow. Also applies the photo's rotation. */
async function shrink(file: File): Promise<HTMLCanvasElement | File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return c;
  } catch {
    return file;
  }
}
