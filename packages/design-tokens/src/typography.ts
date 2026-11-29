import type { FontFamily, FontWeight } from './index.js';

export type TypographyRole =
  | 'display'
  | 'headline'
  | 'eyebrow'
  | 'overline'
  | 'subtitle'
  | 'subheading'
  | 'body'
  | 'metric'
  | 'caption'
  | 'citation'
  | 'footer'
  | 'label'
  | 'code'
  | 'math';

export type TypographyToken = {
  size: number;
  lineHeight: number;
  weight: FontWeight;
  trackingEm: number;
  minSize: number;
  family?: FontFamily;
  uppercase?: boolean;
  tabular?: boolean;
};

export const typographyRoles: Record<TypographyRole, TypographyToken> = {
  display: { size: 72, lineHeight: 86, weight: 700, trackingEm: -0.025, minSize: 52 },
  headline: { size: 52, lineHeight: 64, weight: 700, trackingEm: -0.02, minSize: 44 },
  eyebrow: { size: 22, lineHeight: 28, weight: 700, trackingEm: 0.08, minSize: 20, uppercase: true },
  overline: { size: 20, lineHeight: 26, weight: 600, trackingEm: 0.06, minSize: 18, uppercase: true },
  subtitle: { size: 32, lineHeight: 44, weight: 400, trackingEm: -0.005, minSize: 26 },
  subheading: { size: 30, lineHeight: 40, weight: 600, trackingEm: -0.01, minSize: 26 },
  body: { size: 28, lineHeight: 42, weight: 400, trackingEm: 0, minSize: 24 },
  metric: { size: 68, lineHeight: 76, weight: 700, trackingEm: -0.03, minSize: 44, tabular: true },
  caption: { size: 22, lineHeight: 30, weight: 400, trackingEm: 0, minSize: 20 },
  citation: { size: 20, lineHeight: 28, weight: 400, trackingEm: 0, minSize: 18 },
  footer: { size: 20, lineHeight: 26, weight: 600, trackingEm: 0.02, minSize: 18 },
  label: { size: 22, lineHeight: 28, weight: 600, trackingEm: 0, minSize: 20, tabular: true },
  code: { size: 22, lineHeight: 34, weight: 400, trackingEm: 0, minSize: 20, family: 'mono', tabular: true },
  math: { size: 42, lineHeight: 54, weight: 700, trackingEm: 0, minSize: 32, family: 'serif' },
};
