// Turns a photo of a signed and stamped sheet into ink on a transparent background, so it prints
// cleanly over the voucher instead of as a grey rectangle. The paper is rarely evenly lit, so the
// paper's brightness is estimated per area (a coarse grid) instead of with one global value.

export interface CleanedPixels {
  /** RGBA, same size as the input; the paper is fully transparent. */
  data: Uint8ClampedArray;
  /** Smallest box holding the ink, or null if no ink was found. */
  bounds: { x: number; y: number; width: number; height: number } | null;
}

const GRID = 16;
/** How much darker than the paper a pixel must be to start counting as ink, and to be fully ink. */
const INK_START = 30;
const INK_FULL = 75;

const luminance = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** Brightness of the paper in each grid cell: a high percentile, so ink doesn't pull it down. */
function paperGrid(data: Uint8ClampedArray, width: number, height: number): number[][] {
  const grid: number[][] = [];
  for (let gy = 0; gy < GRID; gy++) {
    const row: number[] = [];
    for (let gx = 0; gx < GRID; gx++) {
      const x0 = Math.floor((gx * width) / GRID);
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * width) / GRID));
      const y0 = Math.floor((gy * height) / GRID);
      const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * height) / GRID));
      const values: number[] = [];
      for (let y = y0; y < Math.min(y1, height); y++) {
        for (let x = x0; x < Math.min(x1, width); x++) {
          const i = (y * width + x) * 4;
          values.push(luminance(data[i], data[i + 1], data[i + 2]));
        }
      }
      values.sort((a, b) => a - b);
      row.push(values.length ? values[Math.floor(values.length * 0.9)] : 255);
    }
    grid.push(row);
  }
  return grid;
}

/** Paper brightness at a pixel, interpolated between the centers of the grid cells. */
function paperAt(grid: number[][], x: number, y: number, width: number, height: number): number {
  const fx = Math.min(Math.max((x / width) * GRID - 0.5, 0), GRID - 1);
  const fy = Math.min(Math.max((y / height) * GRID - 0.5, 0), GRID - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, GRID - 1);
  const y1 = Math.min(y0 + 1, GRID - 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const top = grid[y0][x0] * (1 - tx) + grid[y0][x1] * tx;
  const bottom = grid[y1][x0] * (1 - tx) + grid[y1][x1] * tx;
  return top * (1 - ty) + bottom * ty;
}

export function cleanSignaturePixels(data: Uint8ClampedArray, width: number, height: number): CleanedPixels {
  const out = new Uint8ClampedArray(data.length);
  if (width <= 0 || height <= 0) return { data: out, bounds: null };

  const grid = paperGrid(data, width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const ink = paperAt(grid, x, y, width, height) - luminance(data[i], data[i + 1], data[i + 2]);
      const strength = Math.min(Math.max((ink - INK_START) / (INK_FULL - INK_START), 0), 1);
      const alpha = Math.round(strength * (data[i + 3] ?? 255));
      out[i] = data[i];
      out[i + 1] = data[i + 1];
      out[i + 2] = data[i + 2];
      out[i + 3] = alpha;
      if (alpha > 0) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    data: out,
    bounds: maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  };
}
