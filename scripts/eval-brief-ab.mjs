import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { Studio } from '../packages/service/dist/index.js';
import * as agentPkg from '../packages/agent/dist/index.js';

const OUT_ROOT = 'artifacts/brief-ab';

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Naive pre-upgrade baseline: converts a raw brief into a flat outline
 * without deck-thinking, mode-aware density, theme inference, or multi-candidate comparison.
 */
function buildBaselineOutline(briefItem) {
  const sentences = splitSentences(briefItem.brief);
  const title = sentences[0]?.slice(0, 80) || briefItem.id;
  const targetBodyCount = Math.max(3, Math.min(6, (briefItem.slideCount ? briefItem.slideCount - 1 : sentences.length)));
  const slides = [];
  for (let i = 0; i < targetBodyCount; i++) {
    const chunk = sentences[i] ?? sentences[sentences.length - 1] ?? briefItem.brief;
    const locked = briefItem.lockedTitles?.[i];
    const slideTitle = locked ?? (chunk.length > 72 ? chunk.slice(0, 69).trimEnd() + '...' : chunk);
    const items = [];
    const clauses = chunk.split(/[,;:]+/u).map((c) => c.trim()).filter((c) => c.length > 4);
    if (clauses.length >= 2) {
      for (const clause of clauses.slice(0, 4)) {
        items.push({ title: clause.slice(0, 44), body: clause.length > 44 ? clause.slice(0, 120) : '' });
      }
    }
    slides.push({
      title: slideTitle,
      body: items.length === 0 ? chunk.slice(0, 220) : '',
      intent: 'auto',
      rows: i === 1 && briefItem.data?.rows ? briefItem.data.rows : [],
      items,
    });
  }
  return {
    requestId: `baseline-${briefItem.id}`,
    title: title.slice(0, 72),
    subtitle: '',
    locale: briefItem.locale,
    ...(briefItem.slideCount ? { includeCover: true } : {}),
    slides,
  };
}

async function renderSvgToPng(page, svg, outPath) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff;overflow:hidden">${svg}</body></html>`);
  await page.screenshot({ path: outPath });
}

async function renderContactSheet(page, heading, pngPaths, outPath) {
  const figures = [];
  for (let i = 0; i < pngPaths.length; i++) {
    const b64 = (await readFile(pngPaths[i])).toString('base64');
    figures.push(`<figure><figcaption>Slide ${i + 1}</figcaption><img src="data:image/png;base64,${b64}"></figure>`);
  }
  await page.setViewportSize({ width: 1600, height: 1080 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:24px;background:#0F172A;color:#F8FAFC;font:16px/1.4 system-ui,sans-serif}
    h1{margin:0 0 16px;font-size:20px;font-weight:700}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    figure{margin:0;background:#1E293B;padding:10px;border-radius:8px;border:1px solid #334155}
    figcaption{font-size:13px;font-weight:600;color:#CBD5E1;margin-bottom:6px}
    img{display:block;width:100%;aspect-ratio:16/9;border-radius:4px;background:#fff}
  </style></head><body><h1>${heading}</h1><div class="grid">${figures.join('')}</div></body></html>`);
  await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: outPath, fullPage: true });
}

function wordCount(text) {
  const t = (text ?? '').trim();
  return t ? t.split(/\s+/u).length : 0;
}

function slideProjectionWords(slide) {
  let total = wordCount(slide.title) + wordCount(slide.body);
  for (const it of slide.items ?? []) {
    total += wordCount(it.title) + wordCount(it.body);
  }
  return total;
}

async function evaluateBrief(page, studio, mode, briefItem, outDir) {
  const deckDir = join(outDir, briefItem.id);
  await mkdir(deckDir, { recursive: true });

  let result;
  let thinkingPlan = null;
  if (mode === 'baseline') {
    const outline = buildBaselineOutline(briefItem);
    result = agentPkg.generateOffline(studio, outline);
  } else {
    if (typeof agentPkg.generateFromBrief !== 'function') {
      throw new Error('agentPkg.generateFromBrief is not implemented yet.');
    }
    const out = agentPkg.generateFromBrief(studio, {
      requestId: `upgraded-${briefItem.id}`,
      brief: briefItem.brief,
      locale: briefItem.locale,
      ...(briefItem.slideCount ? { slideCount: briefItem.slideCount } : {}),
      ...(briefItem.exportTarget ? { exportTarget: briefItem.exportTarget } : {}),
      ...(briefItem.lockedTitles ? { lockedTitles: briefItem.lockedTitles } : {}),
      ...(briefItem.data ? { data: briefItem.data } : {}),
    });
    result = out.result;
    thinkingPlan = out.plan;
  }

  if (result.status !== 'created') {
    return {
      id: briefItem.id,
      category: briefItem.category,
      locale: briefItem.locale,
      mode,
      status: result.status,
      issue: result.issue ?? 'UNKNOWN',
      slideCount: 0,
    };
  }

  const deck = result.deck;
  const preflight = studio.preflightDeck(deck.id, deck.revision, briefItem.locale);
  const pngPaths = [];
  for (let i = 0; i < deck.slides.length; i++) {
    const slide = deck.slides[i];
    const svg = studio.slideSvg(deck.id, slide.id, undefined, briefItem.locale);
    const pngPath = join(deckDir, `slide-${String(i + 1).padStart(2, '0')}.png`);
    await renderSvgToPng(page, svg, pngPath);
    pngPaths.push(pngPath);
  }
  const contactPath = join(deckDir, 'contact-sheet.png');
  await renderContactSheet(page, `${mode.toUpperCase()} — ${briefItem.id} (${briefItem.locale})`, pngPaths, contactPath);

  const pptxExport = await studio.exportDeck({
    deckId: deck.id,
    expectedRevision: deck.revision,
    format: 'pptx',
    locale: briefItem.locale,
  });
  const pptxPath = join(deckDir, `${briefItem.id}.pptx`);
  await writeFile(pptxPath, pptxExport.bytes);

  const wordsPerSlide = deck.slides.map(slideProjectionWords);
  const avgWords = Number((wordsPerSlide.reduce((a, b) => a + b, 0) / wordsPerSlide.length).toFixed(1));
  const maxWords = Math.max(...wordsPerSlide);
  const lockedPreserved = (briefItem.lockedTitles ?? []).every((lt) =>
    deck.slides.some((s) => s.title === lt),
  );
  const templatesUsed = deck.slides.map((s) => `${s.template?.id ?? 'standard'}:${s.layout ?? 'default'}`);
  const candidateCounts = result.trace.map((t) => t.attempts.length);

  return {
    id: briefItem.id,
    category: briefItem.category,
    locale: briefItem.locale,
    mode,
    status: 'created',
    slideCount: deck.slides.length,
    themeId: deck.theme?.id ?? 'default',
    rubricTotal: preflight.rubric.total,
    blockingCount: preflight.blockingCount,
    warningCount: preflight.warningCount,
    hardFailures: preflight.rubric.hardFailures,
    deckFindings: preflight.deckFindings.map((f) => f.code),
    templateDiversity: preflight.storyAudit.templateDiversity,
    maxConsecutiveSameTemplate: preflight.storyAudit.maxConsecutiveSameTemplate,
    notesCoverage: preflight.storyAudit.notesCoverage,
    avgProjectionWords: avgWords,
    maxProjectionWords: maxWords,
    lockedPreserved,
    avgCandidatesEvaluated: Number((candidateCounts.reduce((a, b) => a + b, 0) / candidateCounts.length).toFixed(2)),
    templatesUsed,
    pptxBytes: pptxExport.bytes.byteLength,
    pptxIssues: pptxExport.report?.issues?.length ?? 0,
    contactSheet: contactPath,
    ...(thinkingPlan ? {
      presentationMode: thinkingPlan.presentationMode,
      chosenArc: thinkingPlan.chosenArc.name,
      unknownsCount: thinkingPlan.unknowns.length,
    } : {}),
  };
}

async function buildBlindSheets(page, setName, briefIds) {
  const blindDir = join(OUT_ROOT, 'blind', setName);
  await mkdir(blindDir, { recursive: true });
  const key = [];
  for (const id of briefIds) {
    const baseSheet = join(OUT_ROOT, 'baseline', setName, id, 'contact-sheet.png');
    const upgSheet = join(OUT_ROOT, 'upgraded', setName, id, 'contact-sheet.png');
    if (!existsSync(baseSheet) || !existsSync(upgSheet)) continue;
    // Deterministic flip based on sha256 of id so evaluator cannot guess from position
    const flip = parseInt(createHash('sha256').update(id).digest('hex').slice(0, 2), 16) % 2 === 0;
    const leftPath = flip ? upgSheet : baseSheet;
    const rightPath = flip ? baseSheet : upgSheet;
    const leftB64 = (await readFile(leftPath)).toString('base64');
    const rightB64 = (await readFile(rightPath)).toString('base64');
    await page.setViewportSize({ width: 1800, height: 1100 });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;padding:20px;background:#090D16;color:#F8FAFC;font:16px/1.4 system-ui,sans-serif}
      h1{margin:0 0 12px;font-size:18px}
      .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}
      .col{background:#111827;padding:12px;border-radius:8px;border:1px solid #374151}
      h2{margin:0 0 8px;font-size:15px;color:#93C5FD}
      img{width:100%;display:block;border-radius:4px}
    </style></head><body><h1>Blind Comparison — ${id}</h1><div class="pair">
      <div class="col"><h2>Option A</h2><img src="data:image/png;base64,${leftB64}"></div>
      <div class="col"><h2>Option B</h2><img src="data:image/png;base64,${rightB64}"></div>
    </div></body></html>`);
    await page.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
    const blindPath = join(blindDir, `${id}.png`);
    await page.screenshot({ path: blindPath, fullPage: true });
    key.push({ id, OptionA: flip ? 'upgraded' : 'baseline', OptionB: flip ? 'baseline' : 'upgraded', blindPath });
  }
  await writeFile(join(blindDir, 'blind-key.json'), JSON.stringify(key, null, 2));
  return key;
}

async function main() {
  const modeArg = process.argv.includes('--mode')
    ? process.argv[process.argv.indexOf('--mode') + 1]
    : 'baseline';
  const setsArg = process.argv.includes('--sets')
    ? process.argv[process.argv.indexOf('--sets') + 1].split(',')
    : ['dev', 'acceptance'];

  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    if (modeArg === 'blind') {
      for (const setName of setsArg) {
        const data = JSON.parse(await readFile(`fixtures/public/briefs/${setName}-briefs.json`, 'utf8'));
        const key = await buildBlindSheets(page, setName, data.briefs.map((b) => b.id));
        console.log(`Built ${key.length} blind sheets for ${setName}`);
      }
      return;
    }

    const summary = {};
    for (const setName of setsArg) {
      const data = JSON.parse(await readFile(`fixtures/public/briefs/${setName}-briefs.json`, 'utf8'));
      const outDir = join(OUT_ROOT, modeArg, setName);
      await mkdir(outDir, { recursive: true });
      const results = [];
      for (const briefItem of data.briefs) {
        const studio = new Studio(':memory:');
        try {
          const res = await evaluateBrief(page, studio, modeArg, briefItem, outDir);
          results.push(res);
          console.log(`[${modeArg}/${setName}] ${briefItem.id}: status=${res.status} rubric=${res.rubricTotal ?? '-'} slides=${res.slideCount} avgWords=${res.avgProjectionWords ?? '-'} warnings=${res.warningCount ?? '-'}`);
        } finally {
          studio.close();
        }
      }
      await writeFile(join(outDir, 'summary.json'), JSON.stringify(results, null, 2));
      summary[setName] = results;
    }
    await writeFile(join(OUT_ROOT, `${modeArg}-summary.json`), JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
