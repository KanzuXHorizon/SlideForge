---
name: security-review
description: Reviews untrusted imports, MCP tool boundaries, note privacy, and runtime reliability. Use when auditing ZIP intake, path traversal, auth tokens, or presenter note isolation.
---
# security-review
Use when the described domain is current; read relevant contracts from repository root: docs/SECURITY.md.

Workflow: Run hostile ZIP/SVG/CSV/URL/MCP/prompt tests; check origin, caps, auth, logs, secrets, backup and cancellation; scan release; remediate high/critical.

Output: requirement IDs, actual commands/exits, findings with evidence, repair and recheck, checkpoint.

Boundaries: No access bypass or private fixture upload. Follow root AGENTS.md. If blocked, record exact cause and safe alternative; keep independent work moving.
