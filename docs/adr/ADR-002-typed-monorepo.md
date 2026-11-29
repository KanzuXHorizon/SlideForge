# ADR-002: Typed monorepo

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: pnpm workspace, supported Node LTS, TS strict, React/Vite UI; pin after compatibility spike.

Alternatives rejected for v1: Multiple languages/frameworks, unpinned latest.

Consequences: Single toolchain; dependency and license updates still needed.

Validation: G0 clean install Windows/Linux, dependency graph.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
