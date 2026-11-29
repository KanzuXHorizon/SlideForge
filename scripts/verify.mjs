import { verify } from './verification.mjs';

try {
  if (!verify().ok) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
