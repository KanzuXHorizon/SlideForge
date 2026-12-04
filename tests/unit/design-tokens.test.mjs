import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  artDirectionForGenre,
  chartSeriesColor,
  deriveTonalRamp,
  embeddedTypography,
  fontStackCss,
  measureText,
  mixHex,
  resolveSlideTheme,
  seriesRoleColor,
  slideThemeList,
  softTint,
  typographyRoles,
  uiTokens,
  wcagContrastRatio,
  wrapMeasuredText,
} from '../../packages/design-tokens/dist/index.js';

test('every slide theme gives 12 default chart series distinct colors above 3:1 on both plot surfaces', () => {
  for (const theme of slideThemeList) {
    const colors = Array.from({ length: 12 }, (_, index) => chartSeriesColor(theme, index));
    assert.equal(new Set(colors).size, 12, theme.id);
    assert.deepEqual(colors.slice(0, 6), theme.series, theme.id);
    for (const color of colors) {
      assert.ok(wcagContrastRatio(color, theme.background) >= 3, `${theme.id}: ${color} on background`);
      assert.ok(wcagContrastRatio(color, theme.surface) >= 3, `${theme.id}: ${color} on surface`);
    }
  }
});

test('six distinct slide theme families satisfy WCAG AA contrast and compositional differentiation', () => {
  assert.equal(slideThemeList.length, 6);
  const expectedIds = [
    'academic-professional',
    'editorial-premium',
    'modern-technology',
    'scientific-research',
    'minimal-swiss',
    'dark-professional',
  ];
  assert.deepEqual(slideThemeList.map((t) => t.id), expectedIds);
  assert.equal(new Set(slideThemeList.map((t) => t.headerStyle)).size, 6);
  assert.ok(new Set(slideThemeList.map((t) => t.radius)).size >= 5);
  assert.ok(new Set(slideThemeList.map((t) => t.displayFont)).size >= 2);
  assert.ok(new Set(slideThemeList.map((t) => t.plotStyle)).size === 2);

  for (const theme of slideThemeList) {
    assert.ok(wcagContrastRatio(theme.ink, theme.background) >= 4.5, `${theme.id} ink/bg`);
    assert.ok(wcagContrastRatio(theme.muted, theme.background) >= 4.5, `${theme.id} muted/bg`);
    assert.ok(wcagContrastRatio(theme.ink, theme.surface) >= 4.5, `${theme.id} ink/surface`);
    assert.ok(wcagContrastRatio(theme.muted, theme.surface) >= 4.5, `${theme.id} muted/surface`);
    assert.ok(wcagContrastRatio(theme.onAccent, theme.accent) >= 4.5, `${theme.id} onAccent/accent`);
    assert.ok(wcagContrastRatio(theme.coverInk, theme.coverBg) >= 7.0, `${theme.id} coverInk/coverBg`);
    assert.ok(wcagContrastRatio(theme.warning, theme.background) >= 4.5, `${theme.id} warning/bg`);
    assert.ok(wcagContrastRatio(theme.info, theme.background) >= 4.5, `${theme.id} info/bg`);
    assert.equal(theme.series.length, 6);
    assert.equal(theme.sequentialPalette.length, 5);
    assert.equal(theme.divergingPalette.length, 5);
  }
  assert.equal(resolveSlideTheme({ id: 'academic-paper' }).id, 'academic-professional');
  assert.equal(resolveSlideTheme({ id: 'dark-professional' }).isDark, true);
  assert.equal(resolveSlideTheme({ id: 'editorial-premium' }).displayFont, 'serif');
  assert.equal(resolveSlideTheme({ id: 'editorial-premium' }).plotStyle, 'open');
  assert.equal(resolveSlideTheme({ id: 'modern-technology' }).plotStyle, 'framed');
});

test('multi-font measurement supports Vietnamese diacritics across sans, serif, and mono', () => {
  const sample = 'Tổng quan kiến trúc trình chiếu tiếng Việt 123';
  const sans = measureText(sample, 32, 700, 'sans');
  const serif = measureText(sample, 32, 700, 'serif');
  const mono = measureText(sample, 32, 700, 'mono');

  assert.equal(sans.missing, false);
  assert.equal(serif.missing, false);
  assert.equal(mono.missing, false);
  assert.notEqual(Math.round(sans.width), Math.round(serif.width));
  assert.ok(mono.width > sans.width * 0.9);
  assert.ok(wrapMeasuredText(sample, 420, 32, 700, 'serif').length >= 2);

  const serifCss = embeddedTypography(new Set([700]), new Set(['serif']));
  assert.match(serifCss, /SlideForge Lora/);
  assert.doesNotMatch(serifCss, /SlideForge Inter/);
  assert.match(fontStackCss('serif'), /SlideForge Lora/);
  assert.match(fontStackCss('mono'), /SlideForge Mono/);
});

test('UI light/dark tokens remain separate and meet WCAG AA contrast, and all 14 typography roles exist', () => {
  for (const mode of ['light', 'dark']) {
    const t = uiTokens[mode];
    assert.ok(wcagContrastRatio(t.ink, t.background) >= 4.5);
    assert.ok(wcagContrastRatio(t.muted, t.background) >= 4.5);
    assert.ok(wcagContrastRatio(t.accentInk, t.accent) >= 4.5);
  }
  const roles = ['display', 'headline', 'eyebrow', 'overline', 'subtitle', 'subheading', 'body', 'metric', 'caption', 'citation', 'footer', 'label', 'code', 'math'];
  for (const r of roles) {
    assert.ok(typographyRoles[r], `Missing typography role ${r}`);
    assert.ok(typographyRoles[r].size >= typographyRoles[r].minSize);
  }
  assert.equal(typographyRoles.code.family, 'mono');
});

test('mixHex and softTint produce deterministic bounded blends and fall back cleanly on invalid hex', () => {
  assert.equal(mixHex('#FF0000', '#FFFFFF', 0), '#FFFFFF');
  assert.equal(mixHex('#FF0000', '#FFFFFF', 1), '#FF0000');
  assert.equal(mixHex('#000000', '#FFFFFF', 0.5), '#808080');
  assert.equal(mixHex('#FF0000', '#000000', 2), '#FF0000');
  assert.equal(mixHex('invalid', '#F7F6F3', 0.5), '#F7F6F3');
  assert.equal(softTint('#0F766E', '#F7F6F3', false), mixHex('#0F766E', '#F7F6F3', 0.14));
  assert.equal(softTint('#0F766E', '#0B1220', true), mixHex('#0F766E', '#0B1220', 0.24));
});

test('custom bright brand accent preserves accent, computes WCAG onAccent & accentAccessible, and avoids stale mint accentSoft', () => {
  const branded = resolveSlideTheme({ id: 'scientific-research', accent: '#F37021', background: '#FFFFFF' });
  assert.equal(branded.accent, '#F37021');
  assert.equal(branded.onAccent, '#0B1220');
  assert.ok(wcagContrastRatio(branded.onAccent, branded.accent) >= 4.5);
  assert.ok(branded.accentAccessible, 'Expected accentAccessible token');
  assert.ok(wcagContrastRatio(branded.accentAccessible, branded.background) >= 4.5, `accentAccessible ${branded.accentAccessible} contrast on bg`);
  assert.ok(wcagContrastRatio(branded.accentAccessible, branded.surface) >= 4.5, `accentAccessible ${branded.accentAccessible} contrast on surface`);
  assert.notEqual(branded.accentSoft, '#CCFBF1', 'Stale mint accentSoft must not leak when custom accent is applied');
  assert.equal(branded.accentSoft, softTint('#F37021', '#FFFFFF', false));
});

test('custom backgrounds switch palette polarity while preserving typography and layout identity', () => {
  for (const [id, background, dark] of [
    ['editorial-premium', '#101722', true], ['dark-professional', '#FFFFFF', false],
  ]) {
    const base = resolveSlideTheme({ id });
    const theme = resolveSlideTheme({ id, background });
    assert.equal(theme.id, id);
    assert.equal(theme.displayFont, base.displayFont);
    assert.equal(theme.surfaceStyle, base.surfaceStyle);
    assert.equal(theme.isDark, dark);
    for (const color of [theme.ink, theme.muted, theme.accentAccessible]) {
      assert.ok(wcagContrastRatio(color, theme.background) >= 4.5, `${id}: ${color}`);
      assert.ok(wcagContrastRatio(color, theme.surface) >= 4.5, `${id}: ${color} on surface`);
    }
    const series = Array.from({ length: 12 }, (_, i) => chartSeriesColor(theme, i));
    assert.equal(new Set(series).size, 12);
    assert.ok(series.every((color) => wcagContrastRatio(color, background) >= 3));
  }
});

test('deriveTonalRamp, seriesRoleColor, and artDirectionForGenre uphold WCAG contrast and coherent focus hierarchy', () => {
  for (const theme of slideThemeList) {
    const ramp = deriveTonalRamp(theme, 4);
    assert.equal(ramp.length, 4);
    for (const fill of ramp) {
      const onWhite = wcagContrastRatio(fill, '#FFFFFF');
      assert.ok(onWhite >= 4.5, `${theme.id} tonal step ${fill} white-text contrast=${onWhite}`);
    }
    const focus = seriesRoleColor(theme, 0, 0);
    const muted = seriesRoleColor(theme, 1, 0);
    assert.ok(wcagContrastRatio(focus, theme.background) >= 4.5, `${theme.id} focus series contrast`);
    assert.ok(wcagContrastRatio(muted, theme.background) >= 3.0, `${theme.id} muted series contrast`);
    assert.notEqual(muted, chartSeriesColor(theme, 1), `${theme.id} muted series should subordinate bright secondary`);
  }
  for (const genre of ['executive-finance', 'scientific-academic', 'editorial-story', 'technical-architecture', 'keynote-launch', 'classroom-workshop']) {
    const dir = artDirectionForGenre(genre);
    assert.equal(dir.genre, genre);
    assert.ok(dir.accentBudget === 1 || dir.accentBudget === 2);
  }
});

test('all themes expose distinct series colors for series[0] vs series[1]', () => {
  for (const theme of slideThemeList) {
    assert.notEqual(
      chartSeriesColor(theme, 0).toLowerCase(),
      chartSeriesColor(theme, 1).toLowerCase(),
      `${theme.id} series[0] and series[1] must be distinct`,
    );
  }
});
