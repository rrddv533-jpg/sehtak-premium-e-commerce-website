const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
};
/** Whichever of ink or white reads better on the flavour colour. */
export const readableOn = (hex: string) => (1.05 / (lum(hex) + 0.05) >= (lum(hex) + 0.05) / (lum("#080808") + 0.05) ? "#ffffff" : "#080808");
