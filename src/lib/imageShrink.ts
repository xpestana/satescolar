/** Largest side, in pixels, of the logo embedded in the payment receipt (plenty for ~46 mm on paper). */
export const RECEIPT_LOGO_MAX_PX = 600;

/** Largest side of the logo and photos of the enrollment sheet: 20 mm on paper, ~380 dpi. */
export const PLANILLA_IMAGE_MAX_PX = 300;

/** Pixel size that fits `maxPx` on its largest side, keeping proportions; never enlarges. */
export function fitImageSize(width: number, height: number, maxPx: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, maxPx / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Shrinks a PNG data URL before it goes into a PDF: a full-size logo or photo is stored almost raw
 * and made some files weigh tens of MB. Keeps transparency. Returns the original when it is already
 * small or cannot be decoded.
 */
export function shrinkImageDataUrl(dataUrl: string, maxPx: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = fitImageSize(img.naturalWidth, img.naturalHeight, maxPx);
      if (!width || (width === img.naturalWidth && height === img.naturalHeight)) return resolve(dataUrl);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
