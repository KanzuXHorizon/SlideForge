import { isAbsolute } from 'node:path';
import { z } from 'zod';
import type { HostSettings } from './host.js';

const environmentName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/u);
const configSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  server: z.discriminatedUnion('transport', [
    z.strictObject({
      transport: z.literal('stdio'), command: z.string().max(1024).refine(isAbsolute, 'Use an absolute executable path.'),
      args: z.array(z.string().max(2000)).max(20).optional(),
      cwd: z.string().max(1024).refine(isAbsolute).optional(),
      environment: z.array(environmentName).max(20).optional(),
    }),
    z.strictObject({
      transport: z.literal('http'), endpoint: z.string().url().max(1024), tokenEnvironment: environmentName,
    }),
  ]),
  tools: z.record(z.string().regex(/^[A-Za-z0-9._-]{1,128}$/u), z.enum(['allowed', 'approval-required'])),
});

export function parseHostSettings(input: unknown, env: Readonly<Record<string, string | undefined>>): HostSettings {
  const config = configSchema.safeParse(input);
  if (!config.success) throw new Error('Invalid host configuration. Use an explicit executable or loopback endpoint and tool scopes.');
  const { name, server, tools } = config.data;
  if (Object.keys(tools).length > 100) throw new Error('Too many configured tools.');
  const grants = new Map(Object.entries(tools));
  if (server.transport === 'http') {
    const token = env[server.tokenEnvironment];
    if (!token) throw new Error('The configured token environment variable is missing.');
    return { name, tools: grants, server: { transport: 'http', endpoint: server.endpoint, token } };
  }
  const variables: Record<string, string> = {};
  for (const variable of server.environment ?? []) {
    const value = env[variable];
    if (value !== undefined) variables[variable] = value;
  }
  return { name, tools: grants, server: {
    transport: 'stdio', command: server.command, args: server.args, cwd: server.cwd,
    env: server.environment ? variables : undefined,
  } };
}
