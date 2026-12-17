/** Largest side, in pixels, of the logo embedded in the receipt (plenty for ~46 mm on paper). */
export const RECEIPT_LOGO_MAX_PX = 600;

/** Pixel size that fits `maxPx` on its largest side, keeping proportions; never enlarges. */
export function fitLogoSize(width: number, height: number, maxPx = RECEIPT_LOGO_MAX_PX): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, maxPx / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Shrinks a PNG data URL so the receipt stays light enough to email (a full-size logo made the
 * Demo's receipt ~1 MB). Returns the original when it is already small or cannot be decoded.
 */
export function shrinkLogoDataUrl(dataUrl: string, maxPx = RECEIPT_LOGO_MAX_PX): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = fitLogoSize(img.naturalWidth, img.naturalHeight, maxPx);
      if (!width || (width === img.naturalWidth && height === img.naturalHeight)) return resolve(dataUrl);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
