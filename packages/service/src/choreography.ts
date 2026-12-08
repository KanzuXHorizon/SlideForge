import { flowchartRouteTarget, type Deck, type LocaleTag, type MotionTimeline, type MotionTrack, type Slide } from '@slideforge/contracts';
import { buildLayeredFlowTimeline } from '@slideforge/motion';
import { markBounds } from '@slideforge/scene';
import { compileSlide, type CompileContext } from './compile.js';

export type ChoreographyStyle = 'cinema' | 'subtle' | 'energetic';

const PRIMARY_TARGET_BY_TEMPLATE: Record<string, string> = {
  chart_column: 'chart',
  compare_vertical_bars: 'chart',
  chart_line: 'chart',
  chart_area: 'chart',
  chart_waterfall: 'chart',
  chart_pie: 'chart',
  xygraph: 'chart',
  boxplot: 'chart',
  histogram: 'chart',
  heatmap: 'chart',
  radar: 'chart',
  'table-v2': 'table',
  tbl: 'table',
  'big-numbers': 'kpi',
  'action-number': 'kpi',
  flow_chart: 'diagram',
  architecture: 'diagram',
  timeline: 'diagram',
  vennDiagram: 'diagram',
  pyramid: 'diagram',
  funnel: 'diagram',
  swot_diagram: 'diagram',
  orgchart: 'diagram',
  image: 'artwork',
};

function styleTiming(style: ChoreographyStyle, staggerOverride?: number, packetRepeatOverride?: number) {
  switch (style) {
    case 'subtle':
      return {
        staggerMs: staggerOverride ?? 80,
        packetRepeat: packetRepeatOverride ?? 2,
        offsetY: 14,
        baseDur: 320,
      };
    case 'energetic':
      return {
        staggerMs: staggerOverride ?? 140,
        packetRepeat: packetRepeatOverride ?? 5,
        offsetY: 32,
        baseDur: 460,
      };
    case 'cinema':
    default:
      return {
        staggerMs: staggerOverride ?? 110,
        packetRepeat: packetRepeatOverride ?? 4,
        offsetY: 24,
        baseDur: 380,
      };
  }
}

export function choreographSlideScene(
  slide: Slide,
  deckTheme: Deck['theme'] | undefined,
  locale: LocaleTag,
  compileContext: CompileContext,
  options: { style?: ChoreographyStyle; trigger?: 'onEnter' | 'onClick'; staggerMs?: number; packetRepeat?: number } = {},
): MotionTimeline {
  const style = options.style ?? 'cinema';
  const stageTrigger = options.trigger ?? 'onEnter';
  const stageId = `cinema_${style}`;
  const cfg = styleTiming(style, options.staggerMs, options.packetRepeat);
  const tracks: MotionTrack[] = [];
  const tplId = slide.template?.id ?? 'standard';
  const routes = tplId === 'flow_chart'
    ? (slide.visualData?.diagram?.edges ?? []).flatMap((edge) => {
      const target = flowchartRouteTarget(edge);
      return target ? [target] : [];
    })
    : [];
  if (routes.length) {
    return {
      stages: [{ id: stageId, trigger: stageTrigger }],
      tracks: routes.map((targetId, index) => ({
        id: `decision-route-${index}`, targetId, stageId, trigger: stageTrigger,
        property: 'opacity', presetId: 'fade-in', easing: 'ease-out', fill: 'both',
        delayMs: index * cfg.staggerMs, durationMs: cfg.baseDur,
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      })),
    };
  }

  const pushHeadlineTracks = () => {
    if (slide.title.trim()) {
      tracks.push({
        id: 'cinema-title-op',
        targetId: 'title',
        stageId,
        presetId: 'fade-in',
        property: 'opacity',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs: 0,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      });
      tracks.push({
        id: 'cinema-title-y',
        targetId: 'title',
        stageId,
        presetId: 'slide-in-up',
        property: 'translateY',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs: 0,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 18 }, { offset: 1, value: 0 }],
      });
    }
    if (slide.body.trim()) {
      tracks.push({
        id: 'cinema-body-op',
        targetId: 'body',
        stageId,
        presetId: 'fade-in',
        property: 'opacity',
        trigger: stageTrigger,
        durationMs: Math.round(cfg.baseDur * 0.85),
        delayMs: 110,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      });
    }
  };

  pushHeadlineTracks();

  if (tplId === 'hub_and_spoke') {
    const rawNodes = slide.visualData?.diagram?.nodes;
    const nodeIds = rawNodes?.length
      ? {
          hub: (rawNodes.find((n) => n.role === 'hub') ?? rawNodes[0]!).id,
          spokes: rawNodes.filter((n) => n !== (rawNodes.find((n) => n.role === 'hub') ?? rawNodes[0]!)).slice(0, 6).map((n) => n.id),
        }
      : {
          hub: (slide.items?.[0]?.id ?? 'hub'),
          spokes: (slide.items?.slice(1, 7).map((i) => i.id) ?? ['s1', 's2', 's3']),
        };
    const probeSlide: Slide = {
      ...slide,
      motion: {
        stages: [{ id: 'probe', trigger: 'onEnter' }],
        tracks: [{
          id: 'probe-bg', targetId: 'diagram:container', stageId: 'probe', property: 'opacity',
          trigger: 'onEnter', durationMs: 1, delayMs: 0, easing: 'linear', keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
        }],
      },
    };
    const scene = compileSlide(probeSlide, undefined, locale, deckTheme, compileContext);
    const hubEllipse = scene.marks.find((m) => m.kind === 'ellipse' && m.targetId === `diagram:node:${nodeIds.hub}`);
    const hubBox = hubEllipse ? markBounds(hubEllipse) : undefined;
    const edgeSpecs = nodeIds.spokes.map((spId) => {
      const edgeTarget = `diagram:edge:${nodeIds.hub}_${spId}`;
      const line = scene.marks.find((m) => m.kind === 'line' && m.targetId === edgeTarget);
      const spokeRect = scene.marks.find((m) => m.kind === 'rect' && m.targetId === `diagram:node:${spId}`);
      if (line && line.kind === 'line' && hubBox && spokeRect && spokeRect.kind === 'rect') {
        const cx = hubBox.x + hubBox.width / 2;
        const cy = hubBox.y + hubBox.height / 2;
        const sx = spokeRect.x + spokeRect.width / 2;
        const sy = spokeRect.y + spokeRect.height / 2;
        const dx = sx - cx;
        const dy = sy - cy;
        const tHub = Math.min(1, 1 / Math.max(1e-6, Math.hypot(dx / (hubBox.width / 2), dy / (hubBox.height / 2))));
        const tSpoke = Math.min(1, 1 / Math.max(1e-6, Math.max(Math.abs(dx) / (spokeRect.width / 2), Math.abs(dy) / (spokeRect.height / 2))));
        const p1x = cx + dx * tHub;
        const p1y = cy + dy * tHub;
        const p2x = sx - dx * tSpoke;
        const p2y = sy - dy * tSpoke;
        return {
          targetId: edgeTarget,
          packetTargetId: `diagram:packet:${nodeIds.hub}_${spId}`,
          pathPoints: [{ x: 0, y: 0 }, { x: Math.round(p2x - p1x), y: Math.round(p2y - p1y) }],
        };
      }
      return { targetId: edgeTarget };
    });
    const flow = buildLayeredFlowTimeline({
      stageId,
      trigger: stageTrigger,
      nodes: [
        { targetId: 'diagram:container', role: 'container' },
        { targetId: `diagram:node:${nodeIds.hub}`, role: 'hub' },
        ...nodeIds.spokes.map((id) => ({ targetId: `diagram:node:${id}`, role: 'spoke' as const })),
      ],
      edges: edgeSpecs,
      staggerMs: cfg.staggerMs,
      packetRepeat: cfg.packetRepeat,
    });
    const shifted = flow.tracks.map((t) => ({
      ...t,
      trigger: stageTrigger,
      delayMs: t.delayMs + 140,
    }));
    tracks.push(...shifted);
    return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
  }

  if (tplId === 'chart_bar' || tplId === 'compare_horizontal_bars' || tplId === 'arrow_bars') {
    const barCount = Math.max(slide.rows.length, slide.visualData?.categories?.length ?? 0);
    if (barCount > 0) {
      const flow = buildLayeredFlowTimeline({
        stageId,
        trigger: stageTrigger,
        nodes: [
          { targetId: 'chart:container', role: 'container' },
          ...Array.from({ length: barCount }, (_, idx) => ({ targetId: `chart:bar:${idx}`, role: 'bar' as const })),
        ],
        staggerMs: cfg.staggerMs,
      });
      tracks.push(...flow.tracks.map((t) => ({
        ...t,
        trigger: stageTrigger,
        delayMs: t.delayMs + 120,
      })));
      return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
    }
  }

  if (tplId === 'cycle_diagram' && slide.items?.length) {
    const nodes = slide.items.slice(0, 6);
    const flow = buildLayeredFlowTimeline({
      stageId,
      trigger: stageTrigger,
      nodes: [
        { targetId: 'diagram:container', role: 'container' },
        ...nodes.map((item) => ({ targetId: `diagram:node:${item.id}`, role: 'spoke' as const })),
      ],
      edges: nodes.map((_, idx) => ({ targetId: `diagram:edge:${idx}` })),
      staggerMs: cfg.staggerMs,
    });
    tracks.push(...flow.tracks.map((t) => ({
      ...t,
      trigger: stageTrigger,
      delayMs: t.delayMs + 120,
    })));
    return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
  }

  if (slide.items?.length && !PRIMARY_TARGET_BY_TEMPLATE[tplId]) {
    slide.items.forEach((item, idx) => {
      const targetId = `item:${item.id}`;
      const delayMs = 180 + idx * cfg.staggerMs;
      tracks.push({
        id: `cinema-item-op-${idx}`,
        targetId,
        stageId,
        presetId: 'fade-in',
        property: 'opacity',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      });
      tracks.push({
        id: `cinema-item-y-${idx}`,
        targetId,
        stageId,
        presetId: 'slide-in-up',
        property: 'translateY',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: cfg.offsetY }, { offset: 1, value: 0 }],
      });
    });
    return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
  }

  if (slide.shapes?.length && !PRIMARY_TARGET_BY_TEMPLATE[tplId]) {
    const shapes = slide.shapes.slice(0, 90);
    const stepMs = shapes.length > 8 ? Math.max(40, Math.round(cfg.staggerMs * 0.6)) : cfg.staggerMs;
    shapes.forEach((shape, idx) => {
      const targetId = `shape:${shape.id}`;
      const delayMs = 180 + idx * stepMs;
      tracks.push({
        id: `cinema-shape-op-${idx}`,
        targetId,
        stageId,
        presetId: 'fade-in',
        property: 'opacity',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
      });
      tracks.push({
        id: `cinema-shape-y-${idx}`,
        targetId,
        stageId,
        presetId: 'slide-in-up',
        property: 'translateY',
        trigger: stageTrigger,
        durationMs: cfg.baseDur,
        delayMs,
        fill: 'both',
        easing: 'ease-out',
        keyframes: [{ offset: 0, value: cfg.offsetY }, { offset: 1, value: 0 }],
      });
    });
    return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
  }

  const primaryTarget = PRIMARY_TARGET_BY_TEMPLATE[tplId];
  if (primaryTarget) {
    const isChart = primaryTarget === 'chart';
    tracks.push({
      id: 'cinema-primary-op',
      targetId: primaryTarget,
      stageId,
      presetId: isChart ? 'bar-grow' : 'fade-in',
      property: 'opacity',
      trigger: stageTrigger,
      durationMs: cfg.baseDur + 60,
      delayMs: 180,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: 0 }, { offset: 1, value: 1 }],
    });
    tracks.push({
      id: 'cinema-primary-y',
      targetId: primaryTarget,
      stageId,
      presetId: 'slide-in-up',
      property: 'translateY',
      trigger: stageTrigger,
      durationMs: cfg.baseDur + 60,
      delayMs: 180,
      fill: 'both',
      easing: 'ease-out',
      keyframes: [{ offset: 0, value: Math.round(cfg.offsetY * 0.75) }, { offset: 1, value: 0 }],
    });
  }

  return { stages: [{ id: stageId, trigger: stageTrigger }], tracks };
}
