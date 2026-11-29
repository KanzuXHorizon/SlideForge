# ADR-014: Asset provenance and private import

Status: Accepted design baseline; implementation pending.

Context: Build an original single-user presentation studio with long-term portability and reproducible acceptance.

Decision: Content-addressed blobs, license/source metadata, safe import, private fixtures ignored and local only.

Alternatives rejected for v1: Remote asset scraping or executing raw vendor content.

Consequences: Privacy and portability; licensed catalog limits.

Validation: G1/G8 malicious archive, release scan.

Revisit only when concrete evidence warrants a different compatible approach; record superseding ADR, migration and regression evidence, preserve mandatory outcomes.
