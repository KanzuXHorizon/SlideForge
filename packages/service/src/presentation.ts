import { randomBytes, randomUUID } from 'node:crypto';
import { presentationActionSchema, StudioError } from '@slideforge/contracts';
import type { AudienceSnapshot, Deck, LocaleTag, PresenterSnapshot, Screen, Slide } from '@slideforge/contracts';

type Session = {
  id: string; token: string; revision: number; deck: Deck; slides: Slide[];
  index: number; stage: number; screen: Screen; seq: number; frameSeq: number; rewind: boolean;
  timerMs: number; runningSince: number | null; accessed: number;
  previous?: { slide: Slide; stage: number };
  locale?: LocaleTag;
};
const lifetime = 30 * 60 * 1000;
const stages = (slide: Slide) => slide.motion?.stages.filter(({ trigger }) => trigger === 'onClick').length ?? 0;
const elapsed = (session: Session, now: number) => Math.trunc(session.timerMs + (session.runningSince === null ? 0 : now - session.runningSince));

function audienceState(session: Session): AudienceSnapshot {
  const slide = session.slides[session.index]!;
  return {
    seq: session.seq, frameSeq: session.frameSeq, slideId: slide.id, index: session.index, count: session.slides.length,
    stage: session.stage, stageCount: stages(slide), screen: session.screen,
  };
}

export class Presentations {
  private readonly sessions = new Map<string, Session>();
  private readonly audiences = new Map<string, Session>();

  create(deck: Deck, selected?: string, locale?: LocaleTag) {
    const slides = deck.slides.filter(({ hidden, trashed }) => !hidden && !trashed);
    if (!slides.length) throw new StudioError('conflict', 'This deck has no visible slides.');
    const now = performance.now();
    for (const session of this.sessions.values()) {
      if (now - session.accessed > lifetime) this.remove(session);
    }
    if (this.sessions.size >= 12) throw new StudioError('conflict', 'Close an existing presentation session first.');
    const session: Session = {
      id: randomUUID(), token: randomBytes(24).toString('hex'), deck, slides,
      revision: deck.revision, index: Math.max(0, slides.findIndex(({ id }) => id === selected)), stage: 0,
      screen: 'slide', seq: 1, frameSeq: 1, rewind: false, timerMs: 0, runningSince: now, accessed: now, locale,
    };
    this.sessions.set(session.id, session);
    this.audiences.set(session.token, session);
    return this.presenter(session.id);
  }

  private remove(session: Session) {
    this.sessions.delete(session.id);
    this.audiences.delete(session.token);
  }

  private require(session: Session | undefined) {
    const now = performance.now();
    if (session && now - session.accessed <= lifetime) {
      session.accessed = now;
      return session;
    }
    if (session) this.remove(session);
    throw new StudioError('missing', 'The presentation session is closed or unavailable.');
  }

  end(id: string) {
    const session = this.require(this.sessions.get(id));
    this.remove(session);
  }

  presenter(id: string): PresenterSnapshot {
    const session = this.require(this.sessions.get(id));
    const slide = session.slides[session.index]!;
    return {
      ...audienceState(session), sessionId: session.id, audienceToken: session.token,
      notes: slide.notes ?? '', revision: session.revision, timerMs: elapsed(session, performance.now()),
      paused: session.runningSince === null, slides: session.slides.map(({ id, title }) => ({ id, title })),
    };
  }

  audience(token: string) {
    return audienceState(this.require(this.audiences.get(token)));
  }

  audienceFrame(token: string) {
    const session = this.require(this.audiences.get(token));
    return {
      deck: session.deck, slide: session.slides[session.index]!, stage: session.stage,
      screen: session.screen, previous: session.previous, locale: session.locale, rewind: session.rewind,
    };
  }

  hostFrame(id: string, slideId: string) {
    const session = this.require(this.sessions.get(id));
    const slide = session.slides.find((candidate) => candidate.id === slideId);
    if (!slide) throw new StudioError('missing', 'Slide not found in this session.');
    return { deck: session.deck, slide, stage: slide.id === session.slides[session.index]?.id ? session.stage : 0, locale: session.locale };
  }

  dispatch(id: string, command: unknown) {
    const parsed = presentationActionSchema.safeParse(command);
    if (!parsed.success) throw new StudioError('invalid', 'Invalid presentation action.');
    const session = this.require(this.sessions.get(id));
    const action = parsed.data;
    if (action.expectedSeq !== session.seq) throw new StudioError('conflict', 'Presentation state changed. Retry with its current sequence.');
    const now = performance.now();
    const lastIndex = session.index;
    const lastStage = session.stage;
    const lastScreen = session.screen;
    switch (action.action) {
      case 'next':
        if (session.stage < stages(session.slides[session.index]!)) session.stage++;
        else if (session.index < session.slides.length - 1) {
          session.index++;
          session.stage = 0;
        }
        break;
      case 'previous':
        if (session.stage > 0) session.stage--;
        else if (session.index > 0) {
          session.index--;
          session.stage = stages(session.slides[session.index]!);
        }
        break;
      case 'jump': {
        const index = session.slides.findIndex(({ id }) => id === action.slideId);
        if (index < 0) throw new StudioError('missing', 'That slide is unavailable in this presentation.');
        session.index = index;
        session.stage = 0;
        break;
      }
      case 'screen':
        session.screen = action.screen;
        break;
      case 'pause':
        session.timerMs = elapsed(session, now);
        session.runningSince = null;
        break;
      case 'resume':
        session.runningSince ??= now;
        break;
      case 'resetTimer':
        session.timerMs = 0;
        if (session.runningSince !== null) session.runningSince = now;
        break;
    }
    if (session.index !== lastIndex) {
      session.previous = { slide: session.slides[lastIndex]!, stage: lastStage };
    } else if (session.stage !== lastStage || action.action === 'jump' || action.action === 'screen') {
      session.previous = undefined;
    }
    if (session.index !== lastIndex || session.stage !== lastStage || session.screen !== lastScreen || action.action === 'jump') {
      session.frameSeq++;
      session.rewind = action.action === 'previous' || action.action === 'screen';
    }
    session.seq++;
    return this.presenter(id);
  }
}
