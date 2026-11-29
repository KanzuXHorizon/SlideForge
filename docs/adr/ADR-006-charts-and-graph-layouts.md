# ADR-006: Charts and graph layouts

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Use ECharts SVG and ELK.js or verified stable equivalents; preserve canonical data and native export.

Alternatives rejected for v1: Raster-only charts, all algorithms from scratch.

Consequences: Mature visualization algorithms; adapter mapping and semantics need tests.

Validation: G3 numeric and graph tests, G7 workbook.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
