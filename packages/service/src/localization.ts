import { createHash } from 'node:crypto';
import { StudioError } from '@slideforge/contracts';
import type { Deck, LocaleTag, LocalizedText, Slide, TranslationStatus } from '@slideforge/contracts';
import { hasSameProtectedTokens } from '@slideforge/i18n';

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
