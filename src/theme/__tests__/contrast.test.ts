import { colors, type ColorScheme, type ThemeColors } from '../colors';
import { AA_BODY_TEXT, contrastRatio, parseHex, relativeLuminance } from '../contrast';

describe('contrast helpers', () => {
  it('parses 3- and 6-digit hex', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('2563EB')).toEqual([37, 99, 235]);
    expect(() => parseHex('blue')).toThrow();
  });

  it('matches the WCAG reference values', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#123456', '#123456')).toBe(1);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#2563EB', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#2563EB'));
  });
});

const TEXT_TOKENS: (keyof ThemeColors)[] = ['text', 'textMuted', 'primary', 'success', 'warning', 'danger'];
const BACKGROUNDS: (keyof ThemeColors)[] = ['background', 'surface'];

describe.each(['light', 'dark'] as ColorScheme[])('%s palette', (scheme) => {
  const c = colors[scheme];

  it.each(TEXT_TOKENS.flatMap((fg) => BACKGROUNDS.map((bg) => [fg, bg] as const)))(
    '%s on %s meets AA for body text',
    (fg, bg) => {
      expect(contrastRatio(c[fg], c[bg])).toBeGreaterThanOrEqual(AA_BODY_TEXT);
    },
  );

  it('onPrimary on primary meets AA for body text', () => {
    expect(contrastRatio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(AA_BODY_TEXT);
  });
});
