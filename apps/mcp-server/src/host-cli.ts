import { open } from 'node:fs/promises';
import { connectTrustedHost, parseHostSettings } from '@slideforge/mcp';

const [file, tool, raw, approval, ...extra] = process.argv.slice(2);
if (!file || (approval && approval !== '--approve') || extra.length) {
  console.error('Usage: pnpm mcp:host <settings.json> [tool-name] [json-object] [--approve]');
  process.exitCode = 2;
} else {
  try {
    const config = await open(file, 'r');
    let data: unknown;
    try {
      const stat = await config.stat();
      if (!stat.isFile() || stat.size > 64 * 1024) throw new Error('Host configuration is too large.');
      const bytes = Buffer.alloc(stat.size + 1);
      const { bytesRead } = await config.read(bytes);
      if (bytesRead !== stat.size) throw new Error('Host configuration changed while reading.');
      data = JSON.parse(bytes.subarray(0, bytesRead).toString('utf8'));
    } finally {
      await config.close();
    }
    const args: unknown = raw ? JSON.parse(raw) : {};
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object.');
    const host = await connectTrustedHost(parseHostSettings(data, process.env));
    try {
      const output = tool
        ? await host.call(tool, args as Record<string, unknown>, approval === '--approve')
        : { tools: await host.list() };
      console.log(JSON.stringify(output, null, 2));
      if ('isError' in output && output.isError) process.exitCode = 1;
    } finally {
      await host.close();
    }
  } catch (error) {
    const message = error instanceof Error && /requires approval|trust scope|Invalid host configuration|configured token/.test(error.message)
      ? error.message : 'Could not run the configured local MCP request.';
    console.error(message);
    process.exitCode = 1;
  }
}
