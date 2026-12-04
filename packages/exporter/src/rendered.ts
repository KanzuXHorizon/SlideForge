import { chromium } from 'playwright';
import JSZip from 'jszip';
import { createHash } from 'node:crypto';
import type { Deck, ExportFidelity, Slide } from '@slideforge/contracts';
import type { ExportSlide } from './export-types.js';

const svgImage = (svg: string) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
const htmlEscape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const doc = (body: string, css: string) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;

export async function printSlides(views: ExportSlide[], format: 'png' | 'pdf') {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, offline: true });
    const page = await context.newPage();
    await page.route(/^https?:\/\//u, (route) => route.abort());
    if (format === 'pdf') {
      const pages = views.map(({ svg }) => `<section>${svg}</section>`).join('');
      const css = '@page{size:1920px 1080px;margin:0}*{box-sizing:border-box}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}section{width:1920px;height:1080px;overflow:hidden;break-after:page}section:last-child{break-after:auto}svg{display:block}';
      await page.setContent(doc(pages, css), { timeout: 10_000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.fonts].map((font) => font.load()));
      });
      return [await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true })];
    }
    const images: Buffer[] = [];
    for (const { svg } of views) {
      await page.setContent(doc(`<img style="display:block" src="${svgImage(svg)}" alt="">`, 'body{margin:0}'), { timeout: 10_000 });
      await page.locator('img').evaluate((image: HTMLImageElement) => image.decode());
      images.push(await page.screenshot({ type: 'png', timeout: 10_000 }));
    }
    return images;
  } finally {
    await browser.close();
  }
}

export async function rasterizeSvgs(
  svgs: ReadonlyArray<{ key: string; svg: string; width: number; height: number }>,
  scale = 4,
): Promise<Map<string, Buffer>> {
  const result = new Map<string, Buffer>();
  if (!svgs.length) return result;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 512, height: 512 },
      deviceScaleFactor: Math.max(1, Math.min(scale, 4)),
      offline: true,
    });
    const page = await context.newPage();
    await page.route(/^https?:\/\//u, (route) => route.abort());
    for (const entry of svgs) {
      if (result.has(entry.key)) continue;
      const w = Math.max(16, Math.min(1920, Math.ceil(entry.width)));
      const h = Math.max(16, Math.min(1080, Math.ceil(entry.height)));
      await page.setViewportSize({ width: Math.max(64, w), height: Math.max(64, h) });
      await page.setContent(
        doc(
          `<img style="display:block;width:${w}px;height:${h}px" src="${svgImage(entry.svg)}" alt="">`,
          'html,body{margin:0;padding:0;background:transparent}',
        ),
        { timeout: 10_000 },
      );
      await page.locator('img').evaluate((image: HTMLImageElement) => image.decode());
      result.set(entry.key, await page.locator('img').screenshot({ type: 'png', omitBackground: true, timeout: 10_000 }));
    }
    return result;
  } finally {
    await browser.close();
  }
}

export async function bundleSlides(files: Uint8Array[], extension: string, fidelity: ExportFidelity) {
  const zip = new JSZip();
  files.forEach((buffer, index) => zip.file(`slide-${String(index + 1).padStart(3, '0')}.${extension}`, buffer));
  zip.file('fidelity.json', JSON.stringify(fidelity, null, 2));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

const WAAPI_PROPERTIES = new Set([
  'opacity', 'translateX', 'translateY', 'scaleX', 'scaleY', 'rotationDeg',
  'strokeProgress', 'clipProgress', 'progress',
]);

export function canUseWaapi(slide: Slide): boolean {
  const tracks = slide.motion?.tracks;
  if (!tracks?.length) return false;
  return tracks.every((track) => WAAPI_PROPERTIES.has(track.property) || Boolean(track.pathPoints && track.pathPoints.length >= 2));
}

export function htmlSlides(deck: Deck, views: ExportSlide[], fidelity: ExportFidelity) {
  const safeJson = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');
  const sources = safeJson(views.map(({ slide, svg, frames, waapi }) =>
    (canUseWaapi(slide) && waapi ? [svg] : (frames.length ? frames : [svg])).map(svgImage)));
  const transitions = safeJson(views.map(({ transitionPlayback }) => transitionPlayback ?? null));
  const shared = safeJson(views.map(({ sharedTransition }) => sharedTransition ?? null));
  const waapiSpecs = safeJson(views.map(({ slide, waapi }) => (canUseWaapi(slide) && waapi ? waapi : null)));
  const waapiSvgs = safeJson(views.map(({ slide, interactiveSvg }) =>
    (canUseWaapi(slide) && interactiveSvg ? Buffer.from(interactiveSvg, 'utf8').toString('base64') : null)));
  const vi = fidelity.locale === 'vi-VN';
  const css = 'html{background:#0d1420;color:white;font:16px system-ui}body{margin:0;height:100dvh;display:grid;grid-template-rows:1fr auto}main{display:grid;place-items:center;min-height:0;overflow:hidden}img,#shared-transition,#shared-transition>svg,#waapi-stage,#waapi-stage>svg{display:block;grid-area:1/1;width:min(100vw,calc((100dvh - 64px) * 16 / 9));aspect-ratio:16/9}#shared-transition>svg,#waapi-stage>svg{width:100%;height:100%}img[hidden],#shared-transition:empty,#waapi-stage[hidden]{display:none}#waapi-stage g[data-sf-target]{transform-box:view-box}nav{height:64px;display:flex;justify-content:center;align-items:center;gap:14px}button{font:inherit;padding:8px 14px;border-radius:6px;cursor:pointer}button:focus-visible{outline:3px solid #facf95}output{min-width:110px;text-align:center}';
  const script = `
const slides=${sources},transitions=${transitions},shared=${shared},waapiSpecs=${waapiSpecs},waapiSvgs=${waapiSvgs};
let i=0,j=0,version=0;
const image=document.querySelector('#slide'),outgoing=document.querySelector('#outgoing'),waapiStage=document.querySelector('#waapi-stage');
const sharedStage=document.querySelector('#shared-transition');
const status=document.querySelector('output'),prev=document.querySelector('#prev'),next=document.querySelector('#next'),replay=document.querySelector('#replay');
const stageFx={durationMs:180,outgoing:[{opacity:1},{opacity:0}],incoming:[{opacity:0.25},{opacity:1}]};
const slidePrefix=${safeJson(vi ? 'Trang chiếu ' : 'Slide ')};
const parser=new DOMParser();
function stageTotal(){
  const spec=waapiSpecs[i];
  return spec?spec.clickStageIds.length+1:slides[i].length;
}
function applyTargetStyles(svg,styles){
  if(!styles)return;
  for(const [target,style] of Object.entries(styles)){
    for(const el of svg.querySelectorAll('[data-sf-target]')){
      if(el.getAttribute('data-sf-target')!==target)continue;
      if(style.opacity!==undefined)el.style.opacity=String(style.opacity);
      if(style.transform!==undefined)el.style.transform=style.transform;
      if(style.clipPath!==undefined)el.style.clipPath=style.clipPath;
      if(style.strokeDashoffset!==undefined){
        for(const c of el.querySelectorAll('line,path')){
          c.setAttribute('pathLength','1');
          c.style.strokeDasharray='1 1';
          c.style.strokeDashoffset=String(style.strokeDashoffset);
        }
      }
    }
  }
}
function cancelStageAnimations(){
  for(const el of waapiStage.querySelectorAll('[data-sf-target],[data-sf-target] *')){
    for(const anim of el.getAnimations())anim.cancel();
  }
}
function runWaapiTracks(svg,tracks){
  for(const track of tracks){
    for(const el of svg.querySelectorAll('[data-sf-target]')){
      if(el.getAttribute('data-sf-target')!==track.targetId)continue;
      const opts={duration:Math.max(1,track.durationMs),delay:track.startMs,easing:track.easing,fill:track.fill,iterations:track.repeat};
      if(track.kind==='stroke'){
        for(const c of el.querySelectorAll('line,path')){
          c.setAttribute('pathLength','1');
          c.style.strokeDasharray='1 1';
          c.animate(track.keyframes,opts);
        }
        for(const b of el.querySelectorAll('rect,polygon,text')){
          b.animate([{offset:0,opacity:0},{offset:0.45,opacity:0},{offset:1,opacity:1}],opts);
        }
        continue;
      }
      el.animate(track.keyframes,opts);
    }
  }
}
function mountWaapi(animateEntry,stageChanged,prevStage){
  const spec=waapiSpecs[i],markup=waapiSvgs[i];
  if(!spec||!markup)return false;
  let svg=waapiStage.querySelector('svg');
  const slideSwitched=stageChanged||!svg;
  if(slideSwitched){
    const bin=atob(markup);
    const bytes=new Uint8Array(bin.length);
    for(let k=0;k<bin.length;k++)bytes[k]=bin.charCodeAt(k);
    const xml=new TextDecoder('utf-8').decode(bytes);
    const doc=parser.parseFromString(xml,'image/svg+xml');
    const root=document.importNode(doc.documentElement,true);
    root.setAttribute('role','img');
    root.setAttribute('aria-label',slidePrefix+(i+1));
    waapiStage.replaceChildren(root);
    svg=root;
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const activeStageId=j>0?spec.clickStageIds[j-1]:null;
  if(reduced||!animateEntry||(j<prevStage&&!slideSwitched)){
    cancelStageAnimations();
    applyTargetStyles(svg,spec.stageEndStyles[j]||spec.initialStyles);
    return true;
  }
  if(slideSwitched){
    applyTargetStyles(svg,spec.initialStyles);
    const enterTracks=spec.tracks.filter(t=>t.trigger!=='onClick');
    if(enterTracks.length)runWaapiTracks(svg,enterTracks);
    if(j>0){
      for(let s=0;s<j;s++){
        applyTargetStyles(svg,spec.stageEndStyles[s+1]);
      }
    }
    return true;
  }
  if(activeStageId){
    applyTargetStyles(svg,spec.stageEndStyles[Math.max(0,j-1)]||spec.initialStyles);
    const clickTracks=spec.tracks.filter(t=>t.stageId===activeStageId);
    if(clickTracks.length)runWaapiTracks(svg,clickTracks);
    else applyTargetStyles(svg,spec.stageEndStyles[j]);
  }
  return true;
}
function draw(transition,animateStage,slideChanged=true,prevStage=j,sharedSvg){
  const epoch=++version;
  sharedStage.replaceChildren();
  const oldImgSrc=image.hidden?null:image.getAttribute('src');
  const oldSource=oldImgSrc||(slideChanged&&!waapiStage.hidden?slides[Math.max(0,i-1)]?.[0]:null);
  outgoing.hidden=true;
  for(const node of [image,outgoing,waapiStage])for(const animation of node.getAnimations())animation.cancel();
  const total=stageTotal();
  status.value=(i+1)+' / '+slides.length+' · '+j+' / '+(total-1);
  prev.disabled=i===0&&j===0;
  next.disabled=i===slides.length-1&&j===total-1;
  const usingWaapi=Boolean(waapiSpecs[i]&&waapiSvgs[i]);
  if(usingWaapi){
    image.hidden=true;
    image.removeAttribute('alt');
    waapiStage.hidden=false;
    mountWaapi(animateStage||slideChanged,slideChanged,prevStage);
  }else{
    waapiStage.hidden=true;
    waapiStage.replaceChildren();
    image.hidden=false;
    image.src=slides[i][j];
    image.alt=slidePrefix+(i+1);
  }
  if(sharedSvg&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const svg=parser.parseFromString(sharedSvg,'image/svg+xml').documentElement;
    svg.addEventListener('animationend',event=>{
      if(epoch===version&&event.animationName==='sf-morph-final')sharedStage.replaceChildren();
    });
    sharedStage.replaceChildren(svg);
    return;
  }
  const activeNode=usingWaapi?waapiStage:image;
  const fx=transition||(!usingWaapi&&animateStage?stageFx:null);
  if(!fx||!oldSource||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  outgoing.src=oldSource;
  const ready=usingWaapi?[outgoing.decode()]:[image.decode(),outgoing.decode()];
  Promise.all(ready).then(()=>{
    if(epoch!==version)return;
    outgoing.hidden=false;
    const options={duration:fx.durationMs,fill:'both',easing:transition?'linear':'cubic-bezier(0.22,1,0.36,1)'};
    outgoing.animate(fx.outgoing,options);
    const arrival=activeNode.animate(fx.incoming,options);
    arrival.finished.then(()=>{
      if(epoch===version){outgoing.hidden=true;outgoing.removeAttribute('src');}
    }).catch(()=>{});
  }).catch(()=>{});
}
function step(d){
  const previous=i,previousJ=j,total=stageTotal();
  if(d>0){
    if(j<total-1)j++;
    else if(i<slides.length-1){i++;j=0;}
  }else if(j>0)j--;
  else if(i>0){i--;j=stageTotal()-1;}
  draw(i!==previous?transitions[i]:null,i===previous&&j!==previousJ,i!==previous,previousJ,d>0&&i===previous+1?shared[i]:null);
}
function replaySlide(){
  const prevJ=j;
  if(stageTotal()>1){j=0;draw(transitions[i],true,true,prevJ);return;}
  draw(transitions[i],true,true,prevJ);
}
prev.addEventListener('click',()=>step(-1));
next.addEventListener('click',()=>step(1));
replay.addEventListener('click',replaySlide);
document.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLButtonElement&&e.key===' ')return;
  if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();step(1);}
  else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();step(-1);}
  else if(e.key==='r'||e.key==='R'){e.preventDefault();replaySlide();}
  else if(e.key==='Home'){const prevI=i,prevJ=j;i=0;j=0;draw(null,true,prevI!==0||prevJ!==0,prevJ);}
  else if(e.key==='End'){const prevI=i,prevJ=j;i=slides.length-1;j=stageTotal()-1;draw(null,false,prevI!==i,prevJ);}
});
draw(null,true,true,0);`;
  const hash = (text: string) => createHash('sha256').update(text).digest('base64');
  const csp = `default-src 'none'; img-src data:; script-src 'sha256-${hash(script)}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  const title = htmlEscape(deck.title);
  const body = `<main><img id="outgoing" alt="" aria-hidden="true" hidden><img id="slide" alt=""><div id="waapi-stage" hidden></div><div id="shared-transition" aria-hidden="true"></div></main><nav aria-label="${vi ? 'Điều khiển trình chiếu' : 'Presentation controls'}"><button id="prev">${vi ? 'Quay lại' : 'Previous'}</button><output aria-live="polite"></output><button id="next">${vi ? 'Tiếp theo' : 'Next'}</button><button id="replay" title="R">${vi ? 'Phát lại' : 'Replay'}</button></nav>`;
  return Buffer.from(`<!doctype html><html lang="${fidelity.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${title}</title><style>${css}</style></head><body>${body}<script>${script}</script></body></html>`);
}
