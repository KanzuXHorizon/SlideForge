---
name: mcp-contracts
description: Implement and verify MCP tools, resources, prompts and client.
---
# mcp-contracts
Use when the described domain is current; read relevant contracts from repository root: docs/MCP.md; spec/mcp-tools.json.

Workflow: Read pinned official SDK; validate schemas, scope, revision/idempotency; test actual stdio/HTTP client handshake; malformed/cancel/origin/reconnect; host fallback.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No invented protocol or arbitrary shell/file access. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
