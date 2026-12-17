import { describe, expect, it } from "vitest";
import { fitLogoSize } from "./receiptLogo";

describe("fitLogoSize", () => {
  it("shrinks the largest side to the limit, keeping proportions", () => {
    expect(fitLogoSize(2400, 1200)).toEqual({ width: 600, height: 300 });
    expect(fitLogoSize(1000, 3000, 600)).toEqual({ width: 200, height: 600 });
  });

  it("never enlarges a small logo", () => {
    expect(fitLogoSize(300, 120)).toEqual({ width: 300, height: 120 });
  });

  it("returns 0×0 for an image without size", () => {
    expect(fitLogoSize(0, 100)).toEqual({ width: 0, height: 0 });
  });
});
