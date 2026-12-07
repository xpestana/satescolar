import { describe, expect, it } from "vitest";
import { cleanSignaturePixels } from "./cleanSignaturePixels";

/** A sheet of paper whose brightness goes from `from` (left) to `to` (right). */
function paper(width: number, height: number, from: number, to: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const v = Math.round(from + ((to - from) * x) / (width - 1));
      data.set([v, v, v, 255], i);
    }
  }
  return data;
}

const alphaAt = (data: Uint8ClampedArray, width: number, x: number, y: number) => data[(y * width + x) * 4 + 3];

describe("cleanSignaturePixels", () => {
  it("makes unevenly lit paper transparent", () => {
    const { data, bounds } = cleanSignaturePixels(paper(64, 64, 170, 240), 64, 64);
    expect(bounds).toBeNull();
    expect(alphaAt(data, 64, 0, 0)).toBe(0);
    expect(alphaAt(data, 64, 63, 63)).toBe(0);
  });

  it("keeps the ink with its color and crops to it", () => {
    const width = 64;
    const source = paper(width, 64, 180, 230);
    for (let x = 10; x < 30; x++) source.set([20, 40, 140, 255], (20 * width + x) * 4); // blue stroke
    const { data, bounds } = cleanSignaturePixels(source, width, 64);
    expect(alphaAt(data, width, 15, 20)).toBe(255);
    expect(Array.from(data.slice((20 * width + 15) * 4, (20 * width + 15) * 4 + 3))).toEqual([20, 40, 140]);
    expect(alphaAt(data, width, 15, 40)).toBe(0);
    expect(bounds).toEqual({ x: 10, y: 20, width: 20, height: 1 });
  });

  it("handles an empty image", () => {
    expect(cleanSignaturePixels(new Uint8ClampedArray(0), 0, 0).bounds).toBeNull();
  });
});
