import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast.ts";

describe("contrastRatio", () => {
  it("REQ-DASH-007: is 21 for black on white and 1 for the same colour", () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([12, 34, 56], [12, 34, 56])).toBe(1);
  });

  it("REQ-DASH-007: puts #767676 on white just above 4.5 and #777777 just below", () => {
    expect(contrastRatio([0x76, 0x76, 0x76], [255, 255, 255])).toBeCloseTo(4.54, 2);
    expect(contrastRatio([255, 255, 255], [0x77, 0x77, 0x77])).toBeCloseTo(4.48, 2);
  });
});
