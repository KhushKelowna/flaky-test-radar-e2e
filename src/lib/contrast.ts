/** WCAG 2 contrast maths (REQ-DASH-007), for text that axe-core does not check, such as in an SVG. */

/** Red, green and blue, 0 to 255. */
export type Rgb = readonly [number, number, number];

/** The AA minimum for normal-size text. */
export const AA_NORMAL_TEXT = 4.5;

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1 (same colour) to 21 (black on white), in either order. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
