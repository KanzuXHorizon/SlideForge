import { mkdir, writeFile } from 'node:fs/promises';
import { generateOffline } from '../packages/agent/dist/index.js';
import { Studio } from '../packages/service/dist/index.js';

const directory = 'artifacts/demo';
await mkdir(directory, { recursive: true });
const studio = new Studio(':memory:');
const topics = [
  'Research question', 'Sampling design', 'Data collection', 'Quality checks', 'Pilot findings',
  'Model assumptions', 'Study limitations', 'Follow-up protocol', 'Replication', 'Review', 'Next steps',
  'Measure design', 'Field preparation', 'Raw observations', 'Data cleaning', 'Alternative design',
  'Reproducibility', 'Dependencies', 'Future work',
];
try {
  for (const count of [6, 12, 20]) {
    const result = generateOffline(studio, {
      requestId: 'demo-' + count, title: `Field research demo (${count} slides)`,
      subtitle: 'Synthetic example for evaluating slide structure.',
      slides: topics.slice(0, count - 1).map((title, index) => ({
        title,
        body: 'Synthetic outline for an academic presentation.',
        ...(index === 4 ? { rows: [{ label: 'Baseline', value: 0 }, { label: 'Site A', value: 18 }, { label: 'Site B', value: -6.5 }] }
          : { intent: index % 3 === 0 ? 'process' : 'auto', items: [{ title: 'Method', body: 'Document the scope and check assumptions.' },
            { title: 'Evidence', body: 'Identify appropriate sources before drawing conclusions.' }] }),
        notes: 'Synthetic instructor notes. No research claims.',
      })),
    });
    if (result.status !== 'created') throw new Error('A sample deck failed actual layout review.');
    const { deck } = result;
    const stem = `${directory}/field-research-${count}`;
    await writeFile(stem + '.slideforge', await studio.encodeNative(deck.id));
    if (count === 6) {
      for (const format of ['pdf', 'pptx', 'html', 'svg', 'png']) {
        const art = await studio.exportDeck({ deckId: deck.id, expectedRevision: deck.revision, format, includeNotes: format === 'pptx' });
        await writeFile(`${stem}-${format}.${art.extension}`, art.bytes);
        await writeFile(`${stem}-${format}-fidelity.json`, JSON.stringify(art.fidelity, null, 2));
      }
    }
    console.log(`Wrote ${count}-slide sample.`);
  }
} finally {
  studio.close();
}
