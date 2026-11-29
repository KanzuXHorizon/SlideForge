import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('release source excludes private fixtures, local databases, secrets and generated runtime data', () => {
  const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', timeout: 10_000 }).split('\0').filter(Boolean);
  assert.ok(paths.includes('spec/requirements.json'));
  assert.ok(paths.includes('pnpm-lock.yaml'));
  const forbidden = paths.filter((path) =>
    /^(?:fixtures\/private\/|artifacts\/|app-data\/|.*\/node_modules\/)/iu.test(path) ||
    /(?:^|\/)\.env(?:\.|$)/u.test(path) && !path.endsWith('.env.example') ||
    /\.(?:sqlite|sqlite-wal|sqlite-shm|zip)$/iu.test(path));
  assert.deepEqual(forbidden, []);
});
