import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  resolveSlideTheme,
  slideThemeList,
  typographyRoles,
  uiTokens,
  wcagContrastRatio,
} from '../../packages/design-tokens/dist/index.js';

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

  for (const theme of slideThemeList) {
    assert.ok(wcagContrastRatio(theme.ink, theme.background) >= 4.5, `${theme.id} ink/bg`);
    assert.ok(wcagContrastRatio(theme.muted, theme.background) >= 4.5, `${theme.id} muted/bg`);
    assert.ok(wcagContrastRatio(theme.ink, theme.surface) >= 4.5, `${theme.id} ink/surface`);
    assert.ok(wcagContrastRatio(theme.muted, theme.surface) >= 4.5, `${theme.id} muted/surface`);
    assert.ok(wcagContrastRatio(theme.onAccent, theme.accent) >= 4.5, `${theme.id} onAccent/accent`);
    assert.ok(wcagContrastRatio(theme.coverInk, theme.coverBg) >= 7.0, `${theme.id} coverInk/coverBg`);
    assert.equal(theme.series.length, 6);
  }
  assert.equal(resolveSlideTheme({ id: 'academic-paper' }).id, 'academic-professional');
  assert.equal(resolveSlideTheme({ id: 'dark-professional' }).isDark, true);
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
});
