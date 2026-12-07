// Prepares a photo of the agent's signature and stamp for the vouchers: removes the paper, crops to
// the ink and scales it down, returning a transparent PNG ready to upload.

import { cleanSignaturePixels } from "./cleanSignaturePixels";

const MAX_SIDE = 900;
const PADDING = 8;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen"));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo preparar la imagen"))), "image/png")
  );
}

/**
 * Returns the cleaned image as a PNG file. With `removeBackground` off (an image that is already
 * transparent), it is only scaled down.
 */
export async function prepareSignatureStampImage(file: File, removeBackground: boolean): Promise<File> {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sctx = source.getContext("2d");
  if (!sctx) throw new Error("No se pudo preparar la imagen");
  sctx.drawImage(img, 0, 0, width, height);

  let output = source;
  if (removeBackground) {
    const cleaned = cleanSignaturePixels(sctx.getImageData(0, 0, width, height).data, width, height);
    if (!cleaned.bounds) throw new Error("No se encontró la firma ni el sello en la imagen");
    sctx.putImageData(new ImageData(cleaned.data, width, height), 0, 0);

    const b = cleaned.bounds;
    output = document.createElement("canvas");
    output.width = b.width + PADDING * 2;
    output.height = b.height + PADDING * 2;
    const octx = output.getContext("2d");
    if (!octx) throw new Error("No se pudo preparar la imagen");
    octx.drawImage(source, b.x, b.y, b.width, b.height, PADDING, PADDING, b.width, b.height);
  }

  const blob = await canvasToBlob(output);
  return new File([blob], "firma-sello.png", { type: "image/png" });
}
