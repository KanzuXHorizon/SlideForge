import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { connectStdio, loopbackMcp } from '@slideforge/mcp';
import { Studio } from '@slideforge/service';

const database = process.env.SLIDEFORGE_DB ?? join(
  process.env.LOCALAPPDATA ?? process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'),
  'SlideForge', 'studio.sqlite',
);
mkdirSync(dirname(database), { recursive: true });
const studio = new Studio(database);

if (process.argv[2] === '--http') {
  try {
    const listener = loopbackMcp(studio, process.env.SLIDEFORGE_MCP_TOKEN ?? '');
    listener.listen(Number(process.env.SLIDEFORGE_MCP_PORT ?? 4762), '127.0.0.1', () => {
      const address = listener.address();
      if (address && typeof address !== 'string') console.log(`http://127.0.0.1:${address.port}/mcp`);
    });
    const stop = () => listener.close(() => studio.close());
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
  } catch {
    studio.close();
    console.error('Could not start local MCP HTTP. Check the token and port configuration.');
    process.exitCode = 1;
  }
} else if (process.argv.length === 2) {
  const server = await connectStdio(studio);
  process.stdin.once('end', () => { void server.close().then(() => studio.close()); });
} else {
  studio.close();
  console.error('Usage: mcp-server [--http]');
  process.exitCode = 2;
}
