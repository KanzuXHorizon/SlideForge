import type { ExportTrackFidelity, Slide } from '@slideforge/contracts';

export type NativeTarget = { targetId: string; text: boolean; wipeDir?: 'left' | 'right' | 'up' | 'down' };

function easingAttrs(easing: NonNullable<Slide['motion']>['tracks'][number]['easing']): string {
  if (easing === 'linear') return '';
  if (easing === 'ease-out') return ' decel="80000"';
  if (easing === 'ease-in') return ' accel="80000"';
  if (easing === 'ease-in-out') return ' accel="35000" decel="65000"';
  const accel = Math.round(Math.max(0, Math.min(1, easing.x1)) * 100000);
  const decel = Math.round(Math.max(0, Math.min(1, 1 - easing.x2)) * 100000);
  return `${accel > 0 ? ` accel="${accel}"` : ''}${decel > 0 ? ` decel="${decel}"` : ''}`;
}

type TrackKind =
  | { kind: 'fade'; exit: boolean }
  | { kind: 'wipe'; filter: string }
  | { kind: 'motion'; path: string }
  | { kind: 'scale'; x0: number; y0: number; x1: number; y1: number };

export function buildPptxTransitionXml(transition?: Slide['transition']): string {
  if (!transition) return '';
  const speed = transition.durationMs < 350 ? 'fast' : transition.durationMs > 800 ? 'slow' : 'med';
  if (transition.type === 'morph') {
    const dur = Math.max(100, transition.durationMs);
    return `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159"><p:transition spd="${speed}" advClick="1" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" p14:dur="${dur}"><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="${speed}" advClick="1"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
  }
  if (!['cut', 'fade', 'crossfade', 'push', 'wipe'].includes(transition.type)) return '';
  const direction = { left: 'l', right: 'r', up: 'u', down: 'd' }[transition.direction ?? 'left'];
  const effect = transition.type === 'crossfade' ? 'fade' : transition.type;
  const dir = effect === 'wipe' || effect === 'push' ? ` dir="${direction}"` : '';
  return `<p:transition spd="${speed}" advClick="1"><p:${effect}${dir}/></p:transition>`;
}

export function buildPptxTimingXml(slide: Slide, slideXml: string, objects: ReadonlyMap<string, NativeTarget>) {
  const motion = slide.motion;
  if (!motion?.tracks.length) return { xml: '', native: 0, tracks: [] as ExportTrackFidelity[] };
  const targets = new Map<string, Array<{ id: string; text: boolean; wipeDir?: 'left' | 'right' | 'up' | 'down' }>>();
  for (const [, attrs] of slideXml.matchAll(/<p:cNvPr\b([^>]*?)>/gu)) {
    const idMatch = attrs?.match(/\bid="(\d+)"/u);
    const nameMatch = attrs?.match(/\bname="(sf-motion-\d+|!![^"]+)"/u);
    if (!idMatch || !nameMatch) continue;
    const record = objects.get(nameMatch[1]!);
    if (!record) continue;
    const list = targets.get(record.targetId) ?? [];
    list.push({ id: idMatch[1]!, text: record.text, wipeDir: record.wipeDir });
    targets.set(record.targetId, list);
  }

  const opacityCounts = new Map<string, number>();
  const scaleSiblings = new Map<string, { v0: number; v1: number }>();
  for (const track of motion.tracks) {
    if (track.property === 'opacity') opacityCounts.set(track.targetId, (opacityCounts.get(track.targetId) ?? 0) + 1);
    if (track.property === 'scaleX' || track.property === 'scaleY') {
      scaleSiblings.set(`${track.stageId}:${track.targetId}:${track.property}`, {
        v0: track.keyframes[0]?.value ?? 1,
        v1: track.keyframes.at(-1)?.value ?? 1,
      });
    }
  }

  function classifyTrack(track: NonNullable<Slide['motion']>['tracks'][number]): TrackKind | undefined {
    if (!targets.has(track.targetId)) return undefined;
    const first = track.keyframes[0];
    const last = track.keyframes.at(-1);
    const rep = track.repeat ?? 1;
    const fill = track.fill ?? 'both';
    if (track.pathPoints && track.pathPoints.length >= 2) {
      const origin = track.pathPoints[0]!;
      const segs = track.pathPoints.slice(1).map((p) =>
        `L ${((p.x - origin.x) / 1920).toFixed(4)} ${((p.y - origin.y) / 1080).toFixed(4)}`,
      );
      return { kind: 'motion', path: `M 0 0 ${segs.join(' ')} E` };
    }
    if (track.property === 'translateX' || track.property === 'translateY') {
      if (!first || !last) return undefined;
      const x0 = track.property === 'translateX' ? first.value / 1920 : 0;
      const y0 = track.property === 'translateY' ? first.value / 1080 : 0;
      const x1 = track.property === 'translateX' ? last.value / 1920 : 0;
      const y1 = track.property === 'translateY' ? last.value / 1080 : 0;
      return { kind: 'motion', path: `M ${x0.toFixed(4)} ${y0.toFixed(4)} L ${x1.toFixed(4)} ${y1.toFixed(4)} E` };
    }
    if (track.property === 'scaleX' || track.property === 'scaleY') {
      if (!first || !last) return undefined;
      const siblingKey = `${track.stageId}:${track.targetId}:${track.property === 'scaleX' ? 'scaleY' : 'scaleX'}`;
      const other = scaleSiblings.get(siblingKey);
      return {
        kind: 'scale',
        x0: track.property === 'scaleX' ? first.value : (other?.v0 ?? 1),
        y0: track.property === 'scaleY' ? first.value : (other?.v0 ?? 1),
        x1: track.property === 'scaleX' ? last.value : (other?.v1 ?? 1),
        y1: track.property === 'scaleY' ? last.value : (other?.v1 ?? 1),
      };
    }
    if ((track.property === 'clipProgress' || track.property === 'strokeProgress' || track.property === 'progress')
      && rep === 1 && first?.value === 0 && last?.value === 1) {
      const horizontalChart = slide.template?.id === 'chart_bar' || slide.template?.id === 'compare_horizontal_bars' || slide.template?.id === 'arrow_bars';
      const defaultWipe = track.presetId === 'bar-grow' ? (horizontalChart ? 'wipe(right)' : 'wipe(up)') : 'wipe(right)';
      return { kind: 'wipe', filter: defaultWipe };
    }
    if (track.property === 'opacity' && opacityCounts.get(track.targetId) === 1 && rep === 1 && fill === 'both'
      && track.keyframes.length === 2 && first?.offset === 0 && last?.offset === 1
      && ((first.value === 0 && last.value === 1) || (first.value === 1 && last.value === 0))) {
      return { kind: 'fade', exit: first.value === 1 };
    }
    return undefined;
  }

  const classified = new Map<string, TrackKind>();
  for (const track of motion.tracks) {
    const kind = classifyTrack(track);
    if (kind) classified.set(track.id, kind);
  }

  const builds = new Set<string>();
  const emittedScaleKeys = new Set<string>();
  const nativeTrackIds = new Set<string>();
  let nextId = 3;
  let native = 0;

  function sequence(automatic: boolean, stages: NonNullable<Slide['motion']>['stages']) {
    const effects: string[] = [];
    const outer = nextId++;
    const group = nextId++;
    for (const stage of stages) {
      for (const track of motion!.tracks.filter(({ stageId, trigger }) => stageId === stage.id && trigger === stage.trigger)) {
        const kind = classified.get(track.id);
        if (!kind) continue;
        native++;
        nativeTrackIds.add(track.id);
        if (kind.kind === 'scale') {
          const sk = `${track.stageId}:${track.targetId}`;
          if (emittedScaleKeys.has(sk)) continue;
          emittedScaleKeys.add(sk);
        }
        const delay = track.delayMs + (stage.timeMs ?? 0);
        const duration = Math.max(1, track.durationMs);
        const repeatCount = track.repeat ?? 1;
        const repeatAttr = repeatCount > 1 ? ` repeatCount="${repeatCount * 1000}"` : '';
        const easeAttr = easingAttrs(track.easing);
        for (const { id: spid, text, wipeDir } of targets.get(track.targetId)!) {
          const effect = nextId++;
          const nodeType = !automatic && effects.length === 0
            ? 'clickEffect'
            : track.trigger === 'afterPrevious'
              ? 'afterEffect'
              : 'withEffect';
          const target = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
          if (kind.kind === 'fade' || kind.kind === 'wipe') {
            const firstChild = nextId++;
            const secondChild = nextId++;
            const exit = kind.kind === 'fade' && kind.exit;
            const set = exit ? secondChild : firstChild;
            const anim = exit ? firstChild : secondChild;
            if (text && kind.kind === 'fade') builds.add(spid);
            const visibility = `<p:set><p:cBhvr><p:cTn id="${set}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${exit ? duration - 1 : 0}"/></p:stCondLst></p:cTn>${target}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="${exit ? 'hidden' : 'visible'}"/></p:to></p:set>`;
            const filter = kind.kind === 'fade'
              ? 'fade'
              : track.property === 'strokeProgress' && wipeDir
                ? `wipe(${wipeDir})`
                : kind.filter;
            const animEffect = `<p:animEffect transition="${exit ? 'out' : 'in'}" filter="${filter}"><p:cBhvr><p:cTn id="${anim}" dur="${duration}"${easeAttr}/>${target}</p:cBhvr></p:animEffect>`;
            effects.push(`<p:par><p:cTn id="${effect}" presetID="10" presetClass="${exit ? 'exit' : 'entr'}" presetSubtype="0" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${exit ? animEffect + visibility : visibility + animEffect}</p:childTnLst></p:cTn></p:par>`);
          } else if (kind.kind === 'motion') {
            const anim = nextId++;
            const isPacket = track.targetId.startsWith('diagram:packet:');
            const packetEase = isPacket && !easeAttr ? ' accel="25000" decel="25000"' : easeAttr;
            const animMotion = `<p:animMotion path="${kind.path}" pathEditMode="relative" origin="layout"><p:cBhvr><p:cTn id="${anim}" dur="${duration}"${repeatAttr}${packetEase} fill="hold"/>${target}</p:cBhvr></p:animMotion>`;
            if (isPacket) {
              const showId = nextId++;
              const fadeInId = nextId++;
              const hideId = nextId++;
              const totalRun = duration * repeatCount;
              const showSet = `<p:set><p:cBhvr><p:cTn id="${showId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${target}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`;
              const fadeIn = `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${fadeInId}" dur="140"/>${target}</p:cBhvr></p:animEffect>`;
              const hideSet = `<p:set><p:cBhvr><p:cTn id="${hideId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${totalRun}"/></p:stCondLst></p:cTn>${target}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="hidden"/></p:to></p:set>`;
              effects.push(`<p:par><p:cTn id="${effect}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${showSet}${fadeIn}${animMotion}${hideSet}</p:childTnLst></p:cTn></p:par>`);
            } else {
              effects.push(`<p:par><p:cTn id="${effect}" presetID="0" presetClass="path" presetSubtype="0" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${animMotion}</p:childTnLst></p:cTn></p:par>`);
            }
          } else {
            const anim = nextId++;
            const animScale = `<p:animScale><p:cBhvr><p:cTn id="${anim}" dur="${duration}"${repeatAttr}${easeAttr} fill="hold"/>${target}</p:cBhvr><p:from x="${Math.round(kind.x0 * 100000)}" y="${Math.round(kind.y0 * 100000)}"/><p:to x="${Math.round(kind.x1 * 100000)}" y="${Math.round(kind.y1 * 100000)}"/></p:animScale>`;
            effects.push(`<p:par><p:cTn id="${effect}" presetID="6" presetClass="emph" presetSubtype="0" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${animScale}</p:childTnLst></p:cTn></p:par>`);
          }
        }
      }
    }
    if (!effects.length) return '';
    const onBegin = automatic ? '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>' : '';
    return `<p:par><p:cTn id="${outer}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>${onBegin}</p:stCondLst><p:childTnLst><p:par><p:cTn id="${group}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effects.join('')}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }

  const automatic = sequence(true, motion.stages.filter(({ trigger }) => trigger !== 'onClick'));
  const clicks = motion.stages.filter(({ trigger }) => trigger === 'onClick').map((stage) => sequence(false, [stage]));
  const tracks: ExportTrackFidelity[] = motion.tracks.map((track) => {
    const base = {
      slideId: slide.id,
      stageId: track.stageId,
      trackId: track.id,
      targetId: track.targetId,
      presetId: track.presetId ?? 'custom',
      property: track.property,
    };
    const kind = classified.get(track.id);
    if (nativeTrackIds.has(track.id) && kind) {
      if ((kind.kind === 'fade' || kind.kind === 'motion') && typeof track.easing === 'string') {
        return { ...base, status: 'native' };
      }
      const approxReason = kind.kind === 'wipe'
        ? `PowerPoint wipe approximates smooth "${track.property}" progress.`
        : kind.kind === 'scale'
          ? 'PowerPoint animScale approximates transform scale keyframes.'
          : `PowerPoint ${kind.kind} approximates custom easing.`;
      return { ...base, status: 'approximated', reason: approxReason };
    }
    const reason = !targets.has(track.targetId)
      ? 'Target object is flattened or has no PowerPoint shape ID.'
      : `PowerPoint timing does not export "${track.property}" track configuration natively.`;
    return { ...base, status: 'static', reason };
  });

  if (!native) return { xml: '', native, tracks };
  const buildList = builds.size ? `<p:bldLst>${[...builds].map((spid) => `<p:bldP spid="${spid}" grpId="0"/>`).join('')}</p:bldLst>` : '';
  const xml = `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${automatic}${clicks.join('')}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${buildList}</p:timing>`;
  return { xml, native, tracks };
}
