/**
 * Colour arithmetic for the theme checks: OKLCH to sRGB, WCAG contrast, OKLab distance.
 *
 * It exists so that "every text token clears AA in every world" is computed from the stylesheet
 * rather than believed. Only `test:themes` imports it: nothing at runtime does.
 */
export type Oklch = { l: number; c: number; h: number };

export const parseOklch = (value: string): Oklch | null => {
  const match = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(value);
  return match ? { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) } : null;
};

const toOklab = ({ l, c, h }: Oklch): [number, number, number] => {
  const radians = (h * Math.PI) / 180;
  return [l, c * Math.cos(radians), c * Math.sin(radians)];
};

/** Linear-light sRGB, each channel clamped into gamut. */
export const toLinearSrgb = (color: Oklch): [number, number, number] => {
  const [L, a, b] = toOklab(color);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
};

const relativeLuminance = (color: Oklch): number => {
  const [r, g, b] = toLinearSrgb(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2.1 contrast ratio, 1 to 21. */
export const contrastRatio = (a: Oklch, b: Oklch): number => {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** Euclidean distance in OKLab, times 100. Under about 12, two hues read as one at text size. */
export const okDistance = (a: Oklch, b: Oklch): number => {
  const [x, y] = [toOklab(a), toOklab(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

export const toHex = (color: Oklch): string =>
  "#" +
  toLinearSrgb(color)
    .map((channel) => {
      const encoded = channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
      return Math.round(encoded * 255).toString(16).padStart(2, "0");
    })
    .join("");
