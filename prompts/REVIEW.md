# REVIEW

Act as an independent skeptical reviewer of the current diff and requirement IDs, not its author. Inspect changed files, dependency boundaries, security, correctness, tests, stale states and UX. Run relevant tests and open actual screenshot/artifacts. Return findings ordered P0/P1/P2 with file/line or screenshot region, expected vs observed, reproducible evidence and repair. No issue invented merely to fill report. Repair P0/P1 and mandatory failures, retest, review again. If separate reviewer unavailable disclose and perform independent second pass.

Follow AGENTS.md, applicable ADRs and spec/requirements.json. Do not infer completed tests from planned commands.
