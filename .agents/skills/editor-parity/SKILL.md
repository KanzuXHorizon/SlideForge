---
name: editor-parity
description: Implements and verifies Studio direct editing, slide management, presenter controls, and MCP action parity. Use when adding editor operations or checking spec/action-parity.json.
---

# Workflow
Read docs/USER_JOURNEYS.md, MCP_ACTION_PARITY.md, spec/action-parity.json. Choose one operation or journey. Write real UI and SDK assertions, implement shared strict command, test invalid input/CAS/undo/reopen, inspect screenshot and keyboard flow. Do not add parallel state or fake controls. Log evidence and review.
