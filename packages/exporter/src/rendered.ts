import { chromium } from 'playwright';
import JSZip from 'jszip';
import { createHash } from 'node:crypto';
import type { Deck, ExportFidelity } from '@slideforge/contracts';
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

export async function bundleSlides(files: Uint8Array[], extension: string, fidelity: ExportFidelity) {
  const zip = new JSZip();
  files.forEach((buffer, index) => zip.file(`slide-${String(index + 1).padStart(3, '0')}.${extension}`, buffer));
  zip.file('fidelity.json', JSON.stringify(fidelity, null, 2));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export function htmlSlides(deck: Deck, views: ExportSlide[], fidelity: ExportFidelity) {
  const sources = JSON.stringify(views.map(({ svg, frames }) => (frames.length ? frames : [svg]).map(svgImage)));
  const vi = fidelity.locale === 'vi-VN';
  const css = 'html{background:#0d1420;color:white;font:16px system-ui}body{margin:0;height:100dvh;display:grid;grid-template-rows:1fr auto}main{display:grid;place-items:center;min-height:0}img{display:block;width:min(100vw,calc((100dvh - 64px) * 16 / 9));aspect-ratio:16/9}nav{height:64px;display:flex;justify-content:center;align-items:center;gap:14px}button{font:inherit;padding:8px 14px;border-radius:6px;cursor:pointer}button:focus-visible{outline:3px solid #facf95}output{min-width:110px;text-align:center}';
  const script = `const slides=${sources};let i=0,j=0;const image=document.querySelector('img'),status=document.querySelector('output'),prev=document.querySelector('#prev'),next=document.querySelector('#next');function draw(){image.src=slides[i][j];image.alt=${JSON.stringify(vi ? 'Trang chiếu ' : 'Slide ')}+(i+1);status.value=(i+1)+' / '+slides.length+' · '+j+' / '+(slides[i].length-1);prev.disabled=i===0&&j===0;next.disabled=i===slides.length-1&&j===slides[i].length-1;}function step(d){if(d>0){if(j<slides[i].length-1)j++;else if(i<slides.length-1){i++;j=0;}}else if(j>0)j--;else if(i>0){i--;j=slides[i].length-1;} draw();}prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));document.addEventListener('keydown',e=>{if(e.target instanceof HTMLButtonElement&&e.key===' ')return;if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();step(1);}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();step(-1);}else if(e.key==='Home'){i=0;j=0;draw();}else if(e.key==='End'){i=slides.length-1;j=slides[i].length-1;draw();}});draw();`;
  const hash = (text: string) => createHash('sha256').update(text).digest('base64');
  const csp = `default-src 'none'; img-src data:; script-src 'sha256-${hash(script)}'; style-src 'sha256-${hash(css)}'; base-uri 'none'; form-action 'none'`;
  const title = htmlEscape(deck.title);
  const body = `<main><img alt=""></main><nav aria-label="${vi ? 'Điều khiển trình chiếu' : 'Presentation controls'}"><button id="prev">${vi ? 'Quay lại' : 'Previous'}</button><output aria-live="polite"></output><button id="next">${vi ? 'Tiếp theo' : 'Next'}</button></nav>`;
  return Buffer.from(`<!doctype html><html lang="${fidelity.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${title}</title><style>${css}</style></head><body>${body}<script>${script}</script></body></html>`);
}
