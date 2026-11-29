import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

type TrustedServer =
  | { transport: 'stdio'; command: string; args?: string[]; env?: Record<string, string>; cwd?: string }
  | { transport: 'http'; endpoint: string; token: string };
export type HostSettings = {
  name: string;
  server: TrustedServer;
  tools: ReadonlyMap<string, 'allowed' | 'approval-required'>;
};

export async function connectTrustedHost(settings: HostSettings, signal?: AbortSignal) {
  const config = settings.server;
  const connection = config.transport === 'stdio'
    ? new StdioClientTransport({ command: config.command, args: config.args, env: config.env, cwd: config.cwd, stderr: 'ignore', maxBufferSize: 12 * 1024 * 1024 })
    : createHttp(config);
  const client = new Client({ name: settings.name, version: '0.1.0' });
  const timeout = { timeout: 15_000, signal };
  const grants = new Map(settings.tools);
  try {
    await client.connect(connection, timeout);
  } catch (error) {
    await client.close();
    throw error;
  }
  return {
    capabilities: () => client.getServerCapabilities(),
    async list() {
      const discovered = await client.listTools({}, timeout);
      return discovered.tools.filter(({ name }) => grants.has(name));
    },
    async call(name: string, args: Record<string, unknown>, approved = false, callSignal?: AbortSignal) {
      const grant = grants.get(name);
      if (!grant) throw new Error('This tool is outside the configured trust scope.');
      if (grant === 'approval-required' && !approved) throw new Error('This tool requires approval.');
      return client.callTool({ name, arguments: args }, { timeout: 30_000, signal: callSignal ?? signal });
    },
    close: () => client.close(),
  };
}

function createHttp(config: Extract<TrustedServer, { transport: 'http' }>) {
  const url = new URL(config.endpoint);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.hash || url.search) {
    throw new Error('HTTP MCP connections must use an explicit loopback endpoint.');
  }
  return new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: 'Bearer ' + config.token }, redirect: 'error' },
  });
}
