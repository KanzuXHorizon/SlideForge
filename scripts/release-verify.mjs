import { clean, execute, verify } from './verification.mjs';

try {
  if (!clean()) throw new Error('Release verification requires a clean tracked and untracked checkout.');
  const result = verify();
  if (!result.ok) process.exitCode = 1;
  else {
    const command = 'node scripts/check-evidence.mjs ' + result.artifact;
    const evidence = execute(command, 99);
    if (evidence.exitCode !== 0) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
