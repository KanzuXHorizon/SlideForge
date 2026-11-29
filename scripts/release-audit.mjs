import { requirements, reviewed } from './verification.mjs';

const open = requirements.filter(({ id }) => !reviewed[id]?.length);
if (open.length > 0) {
  console.error('Unclosed mandatory requirements ' + open.map(({ id }) => id).join(', '));
  process.exitCode = 1;
} else {
  console.log('All required IDs have review coverage recorded. Fresh verification is still required.');
}
