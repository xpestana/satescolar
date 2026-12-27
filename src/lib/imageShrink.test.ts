import { describe, expect, it } from "vitest";
import { fitImageSize } from "./imageShrink";

describe("fitImageSize", () => {
  it("shrinks the largest side to the limit, keeping proportions", () => {
    expect(fitImageSize(2400, 1200, 600)).toEqual({ width: 600, height: 300 });
    expect(fitImageSize(1000, 3000, 300)).toEqual({ width: 100, height: 300 });
  });

  it("never enlarges a small image", () => {
    expect(fitImageSize(300, 120, 600)).toEqual({ width: 300, height: 120 });
  });

  it("keeps at least one pixel on a very long image", () => {
    expect(fitImageSize(5000, 2, 300)).toEqual({ width: 300, height: 1 });
  });

  it("returns 0×0 for an image without size", () => {
    expect(fitImageSize(0, 100, 300)).toEqual({ width: 0, height: 0 });
  });
});
