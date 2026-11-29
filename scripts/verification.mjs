import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
export const requirements = read('spec/requirements.json').requirements.filter(({ mandatory }) => mandatory);
export const reviewed = read('harness/verified-scope.json');
const git = (args) => {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 15_000 });
  if (result.status !== 0) throw new Error('Git checkout is unavailable.');
  return result.stdout.trim();
};
export const head = () => git(['rev-parse', 'HEAD']);
export const clean = () => git(['status', '--porcelain', '--untracked-files=normal']) === '';
const slash = (value) => value.replaceAll(path.sep, '/');
const hash = (value) => createHash('sha256').update(value).digest('hex');

function outFile(relative, text) {
  const target = path.resolve(root, relative);
  if (!target.startsWith(path.join(root, 'artifacts') + path.sep)) throw new Error('Evidence path must be inside artifacts.');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
  return { path: slash(relative), sha256: hash(text) };
}

export const commandsOf = (requirement) => requirement.command.split(' && ');
const commandOrder = [
  'node scripts/preflight.mjs', 'node scripts/audit-kit.mjs', 'pnpm build', 'pnpm lint', 'pnpm typecheck', 'pnpm test',
  'pnpm test:architecture', 'pnpm test:storage', 'pnpm test:import', 'pnpm test:visual', 'pnpm test:motion',
  'pnpm test:e2e', 'pnpm test:presenter', 'pnpm test:a11y', 'pnpm test:i18n', 'pnpm test:mcp', 'pnpm eval',
  'pnpm test:export', 'pnpm test:raw-visual', 'pnpm test:security', 'pnpm bench', 'pnpm test:release-hygiene', 'pnpm test:release-audit',
];

function executable(command) {
  const [binary, ...args] = command.split(' ');
  if (!['node', 'pnpm'].includes(binary) || args.length < 1 || args.length > 2 ||
      !args.every((argument) => /^[A-Za-z0-9:._/-]+$/u.test(argument)) || (binary === 'pnpm' && args.length !== 1)) {
    throw new Error('Unexpected verification command.');
  }
  if (binary === 'node') return [process.execPath, args];
  const cli = process.env.npm_execpath;
  if (!cli || !path.isAbsolute(cli) || !/pnpm\.[cm]?js$/iu.test(cli)) {
    throw new Error('Run this verifier through pnpm so it can use the pinned CLI.');
  }
  return [process.execPath, [cli, ...args]];
}

export function execute(command, index) {
  const [program, args] = executable(command);
  const started = performance.now();
  const result = spawnSync(program, args, {
    cwd: root, env: { ...process.env, CI: '1', NO_COLOR: '1' }, encoding: 'utf8', timeout: 180_000,
    maxBuffer: 16 * 1024 * 1024, windowsHide: true,
  });
  const exitCode = result.status ?? 1;
  const elapsedMs = Math.round(performance.now() - started);
  const logfile = outFile(`artifacts/verification/${String(index).padStart(2, '0')}.log`,
    `Command: ${command}\nExit: ${exitCode}\nElapsed ms: ${elapsedMs}\n${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.error?.message ?? ''}`);
  console.log(`[${exitCode === 0 ? 'OK' : 'FAIL'}] ${command} (${elapsedMs} ms)`);
  return { command, exitCode, elapsedMs, logfile };
}

export function verify() {
  const commit = head();
  const cleanAtStart = clean();
  const commands = [...new Set([...commandOrder, ...requirements.flatMap(commandsOf)])];
  const results = new Map(commands.map((command, index) => [command, execute(command, index)]));
  const cleanAtEnd = clean() && head() === commit;
  const coverage = requirements.map((requirement) => {
    const steps = commandsOf(requirement).map((command) => results.get(command));
    const fixtureScope = requirement.id !== 'ENG-03' || fs.existsSync(path.join(root, 'fixtures/private/inventory.json'));
    const assertions = fixtureScope ? reviewed[requirement.id] ?? [] : [];
    const exitCode = steps.find((step) => step.exitCode !== 0)?.exitCode ?? 0;
    const status = exitCode !== 0 ? 'fail' : assertions.length && cleanAtStart && cleanAtEnd ? 'pass' : 'pending';
    const evidence = outFile(requirement.evidencePath, JSON.stringify({
      schemaVersion: 1, requirement: requirement.id, status, commit, commands: steps, assertions,
    }, null, 2));
    return {
      id: requirement.id, command: requirement.command, status, commit, exitCode,
      assertions: assertions.length ? assertions : ['Acceptance coverage is still open. See the implementation checkpoint.'],
      artifacts: [evidence, ...steps.map((step) => step.logfile)],
    };
  });
  const report = {
    schemaVersion: 1, commit, requirements: coverage,
    cleanAtStart, cleanAtEnd,
    conditionalChecks: [
      { name: 'Optional external provider', status: 'unverified' },
      { name: 'Optional external MCP host', status: 'unverified' },
    ],
  };
  const artifact = outFile('artifacts/verification/EVAL_REPORT.json', JSON.stringify(report, null, 2));
  const counts = Object.fromEntries(['pass', 'fail', 'pending'].map((status) => [status, coverage.filter((entry) => entry.status === status).length]));
  console.log(JSON.stringify({ commit, cleanAtStart, cleanAtEnd, ...counts, report: artifact.path }));
  const ok = coverage.every(({ status }) => status === 'pass') && [...results.values()].every(({ exitCode }) => exitCode === 0);
  return { ok, artifact: artifact.path };
}
