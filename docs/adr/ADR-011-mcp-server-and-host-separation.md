# ADR-011: MCP server and host separation

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Official SDK, negotiated version, stdio/loopback, explicit client trust; optional sandbox App.

Alternatives rejected for v1: Vendor schema clone, invented protocol, expose public port.

Consequences: Interoperability and safety; host-specific support conditional.

Validation: G5 actual protocol integration.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
