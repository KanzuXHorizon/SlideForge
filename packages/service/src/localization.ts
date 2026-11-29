import { createHash } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';
import type { Deck, LocaleTag, LocalizedText, Slide, TranslationStatus } from '@slideforge/contracts';
import { hasSameProtectedTokens } from '@slideforge/i18n';
import type { CritiqueIssue } from '@slideforge/quality';

function fingerprint(slide: Slide) {
  return createHash('sha256').update(JSON.stringify([slide.title, slide.body])).digest('hex');
}

export function translationStatus(deck: Deck, slide: Slide): TranslationStatus {
  const sourceLocale = deck.sourceLocale ?? 'en-US';
  const locale: LocaleTag = sourceLocale === 'en-US' ? 'vi-VN' : 'en-US';
  const translation = slide.translations?.[locale];
  const sourceHash = fingerprint(slide);
  return {
    sourceLocale, locale, sourceHash, translation: translation ?? null,
    state: translation ? translation.sourceHash === sourceHash ? translation.status : 'stale' : 'missing',
  } as const;
}

export function validateTranslation(deck: Deck, slide: Slide, locale: LocaleTag, candidate: LocalizedText) {
  const current = translationStatus(deck, slide);
  if (locale !== current.locale || candidate.sourceHash !== current.sourceHash) {
    throw new StudioError('conflict', 'The source text or language changed. Reopen the translation before saving.');
  }
  if (candidate.status !== 'approved') return;
  if ((slide.title.trim() && !candidate.title.trim()) || (slide.body.trim() && !candidate.body.trim()) ||
      !hasSameProtectedTokens(slide.title, candidate.title) || !hasSameProtectedTokens(slide.body, candidate.body)) {
    throw new StudioError('invalid', 'The translation must retain all numbers, links and protected notation in each field.');
  }
}

export function localizedSlide(deck: Deck, slide: Slide, locale?: LocaleTag) {
  if (!locale) return slide;
  const status = translationStatus(deck, slide);
  if (status.locale !== locale || status.state !== 'approved' || !status.translation) return slide;
  return { ...slide, title: status.translation.title, body: status.translation.body };
}

export function localizationAuditIssues(deck: Deck, slide: Slide, locale: LocaleTag): CritiqueIssue[] {
  if (locale === (deck.sourceLocale ?? 'en-US')) return [];
  const issues: CritiqueIssue[] = [];
  if ((slide.title.trim() || slide.body.trim()) && translationStatus(deck, slide).state !== 'approved') {
    issues.push({
      category: 'communication', severity: 'error', code: 'TRANSLATION_FALLBACK',
      message: 'The requested language uses source-language headline or body text.',
      suggestion: 'Approve an up-to-date translation or audit the source language.',
    });
  }
  const visual = slide.visualData;
  const labels = [
    ...slide.rows.map(({ label }) => label), ...(visual?.categories ?? []),
    ...(visual?.series ?? []).map(({ name }) => name),
    ...(visual?.diagram?.nodes ?? []).flatMap(({ label, sublabel }) => [label, sublabel]),
    ...(visual?.diagram?.edges ?? []).map(({ label }) => label),
    ...(visual?.venn?.intersections ?? []).map(({ label }) => label),
    ...(slide.items ?? []).flatMap(({ title, body }) => [title, body]),
  ];
  if (labels.some((label) => label?.trim())) {
    issues.push({
      category: 'communication', severity: 'warning', code: 'VISUAL_LOCALIZATION_REVIEW',
      message: 'Chart, diagram, or item labels are shared across languages.',
      suggestion: 'Check these labels in the target-language preview.',
    });
  }
  return issues;
}
