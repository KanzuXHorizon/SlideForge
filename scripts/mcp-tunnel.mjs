import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const mcpPort = Number(process.env.SLIDEFORGE_MCP_PORT ?? 4762);
const bridgePort = Number(process.env.SLIDEFORGE_BRIDGE_PORT ?? 4763);
const tokenArg = process.argv.find((arg) => arg.startsWith('--token='))?.slice('--token='.length);
const token = tokenArg || process.env.SLIDEFORGE_MCP_TOKEN || randomBytes(24).toString('hex');
const secretPath = `/mcp/${randomBytes(24).toString('hex')}`;

if (token.length < 24 || token.length > 256 || !/^[!-~]+$/u.test(token)) {
  console.error('SLIDEFORGE_MCP_TOKEN must be 24-256 printable ASCII characters without spaces.');
  process.exit(1);
}

const mcpEntry = resolve(process.cwd(), 'apps/mcp-server/dist/index.js');
if (!existsSync(mcpEntry)) {
  console.error('Missing apps/mcp-server/dist/index.js. Run `pnpm build` first.');
  process.exit(1);
}

function findCloudflared() {
  if (process.env.CLOUDFLARED_PATH && existsSync(process.env.CLOUDFLARED_PATH)) {
    return process.env.CLOUDFLARED_PATH;
  }
  const localWin = join(homedir(), '.local', 'bin', 'cloudflared.exe');
  if (existsSync(localWin)) return localWin;
  return 'cloudflared';
}

function sanitizeNode(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(sanitizeNode);

  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === '$schema') continue;
    if (k === 'pattern' && typeof v === 'string' && /\\u\{|\\u[0-9a-fA-F]{4}/u.test(v)) continue;
    if (k === 'exclusiveMinimum' && typeof v === 'number') {
      out.minimum = node.type === 'integer' ? v + 1 : v;
      continue;
    }
    if (k === 'exclusiveMaximum' && typeof v === 'number') {
      out.maximum = node.type === 'integer' ? v - 1 : v;
      continue;
    }
    if (k === 'oneOf') {
      out.anyOf = sanitizeNode(v);
      continue;
    }
    if (k === 'const') {
      if (!('type' in node)) out.type = typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string';
      out.enum = [v];
      continue;
    }
    out[k] = sanitizeNode(v);
  }

  // Collapse anyOf of pure string enums into a single string enum
  if (Array.isArray(out.anyOf) && out.anyOf.every((b) => b && b.type === 'string' && Array.isArray(b.enum))) {
    const merged = [...new Set(out.anyOf.flatMap((b) => b.enum))];
    delete out.anyOf;
    out.type = 'string';
    out.enum = merged;
  }

  // Replace JSON Schema 2020-12 tuple (prefixItems + items: false)
  if ('prefixItems' in out) {
    delete out.prefixItems;
    out.type = 'array';
    out.items = { type: 'object', additionalProperties: true };
  }

  return out;
}

function sanitizeToolForChatGPT(tool) {
  if (!tool?.inputSchema) return tool;
  const schema = sanitizeNode(tool.inputSchema);
  if ((tool.name === 'preview_commands' || tool.name === 'batch_commands') && schema.properties?.commands) {
    schema.properties.commands = {
      type: 'array',
      minItems: 1,
      maxItems: 40,
      description: 'Array of SlideForge command objects, each with an `operation` field (e.g. addSlide, switchTemplate, setSlideLayout, updateSlide, updateSmartItems, updateVisualData, updateNotes, applyTheme, insertElement, removeElement, undo, redo).',
      items: { type: 'object', additionalProperties: true },
    };
  }
  return { ...tool, inputSchema: schema };
}

function maybeSanitizeToolsList(bodyText) {
  try {
    const parsed = JSON.parse(bodyText);
    if (parsed?.result?.tools && Array.isArray(parsed.result.tools)) {
      parsed.result.tools = parsed.result.tools.map(sanitizeToolForChatGPT);
      return JSON.stringify(parsed);
    }
  } catch {
    // Non-JSON or SSE chunk — pass through unchanged
  }
  return null;
}

// Local capability-URL bridge for ChatGPT Connectors ("Không xác thực" / No Auth).
// Only requests matching the 48-char random secretPath are forwarded to loopbackMcp.
const bridge = createServer((req, res) => {
  if (req.url !== secretPath) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }
  const reqChunks = [];
  req.on('data', (c) => reqChunks.push(c));
  req.on('end', () => {
    const rawReq = Buffer.concat(reqChunks);
    const isToolsList = rawReq.toString('utf8').includes('"tools/list"');
    const headers = { ...req.headers, host: `127.0.0.1:${mcpPort}`, authorization: `Bearer ${token}` };
    delete headers.origin;
    if (isToolsList) delete headers['accept-encoding'];

    const proxyReq = httpRequest(
      {
        hostname: '127.0.0.1',
        port: mcpPort,
        path: '/mcp',
        method: req.method,
        headers,
      },
      (proxyRes) => {
        if (!isToolsList) {
          res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
          proxyRes.pipe(res);
          return;
        }
        const resChunks = [];
        proxyRes.on('data', (c) => resChunks.push(c));
        proxyRes.on('end', () => {
          const rawRes = Buffer.concat(resChunks).toString('utf8');
          const rewritten = maybeSanitizeToolsList(rawRes);
          if (!rewritten) {
            res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
            res.end(rawRes);
            return;
          }
          const outHeaders = { ...proxyRes.headers };
          delete outHeaders['content-length'];
          outHeaders['content-type'] = 'application/json';
          res.writeHead(proxyRes.statusCode ?? 200, outHeaders);
          res.end(rewritten);
        });
      },
    );
    proxyReq.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'MCP backend unavailable.' }));
    });
    proxyReq.end(rawReq);
  });
});

const mcpProc = spawn(process.execPath, [mcpEntry, '--http'], {
  env: {
    ...process.env,
    SLIDEFORGE_MCP_PORT: String(mcpPort),
    SLIDEFORGE_MCP_TOKEN: token,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let cfProc = null;
let printedBanner = false;

function shutdown(code = 0) {
  bridge.close();
  if (cfProc && !cfProc.killed) cfProc.kill();
  if (mcpProc && !mcpProc.killed) mcpProc.kill();
  process.exit(code);
}

process.once('SIGINT', () => shutdown(0));
process.once('SIGTERM', () => shutdown(0));

mcpProc.stderr.on('data', (chunk) => process.stderr.write(`[mcp] ${chunk}`));
mcpProc.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`MCP HTTP server exited with code ${code}`);
    shutdown(code);
  }
});

mcpProc.stdout.on('data', (chunk) => {
  const text = chunk.toString('utf8');
  process.stdout.write(`[mcp] ${text}`);
  if (!cfProc && text.includes(`http://127.0.0.1:${mcpPort}/mcp`)) {
    bridge.listen(bridgePort, '127.0.0.1', () => {
      const cfBin = findCloudflared();
      cfProc = spawn(
        cfBin,
        ['tunnel', '--url', `http://127.0.0.1:${bridgePort}`, '--http-host-header', `127.0.0.1:${bridgePort}`],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );

      const handleCfOutput = (data) => {
        const line = data.toString('utf8');
        const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/iu);
        if (match && !printedBanner) {
          printedBanner = true;
          const tunnelOrigin = match[0];
          console.log('\n==============================================================');
          console.log(' SlideForge MCP Tunnel Ready for ChatGPT Connector');
          console.log('==============================================================');
          console.log(` MCP Server URL : ${tunnelOrigin}${secretPath}`);
          console.log(' Auth in ChatGPT: Khong xac thuc (No authentication)');
          console.log(' Capabilities   : 49 SlideForge Tools, Skills (slide-authoring),');
          console.log('                  Decks/Slides Resources & Prompts');
          console.log('==============================================================');
          console.log(' Keep this terminal open while using the ChatGPT connector.');
          console.log(' Press Ctrl+C to stop.\n');
        }
      };

      cfProc.stdout.on('data', handleCfOutput);
      cfProc.stderr.on('data', handleCfOutput);
      cfProc.on('error', (err) => {
        console.error(`Failed to launch cloudflared (${cfBin}): ${err.message}`);
        shutdown(1);
      });
      cfProc.on('exit', (code) => {
        if (code !== 0 && code !== null) {
          console.error(`cloudflared exited with code ${code}`);
          shutdown(code);
        }
      });
    });
  }
});
