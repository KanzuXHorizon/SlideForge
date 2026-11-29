# Storage recovery review

Separate review against MOD-01 and MOD-02 following prompts/REVIEW.md. The test migrated SQLite schema 0 revisions, retained IDs, compared old and new snapshots, rejected stale writes, reopened the database before redo, preserved its redo chain across restart, branched after undo, and restored an earlier immutable revision through the command service. The browser drove Undo, then reloaded and used Redo.

The CLI test copied a running WAL database, verified its recovered document and receipt, rejected an invalid source and refused to overwrite a destination. Review identified that routine startup could set WAL before recognizing an unrelated database. Startup now validates the format first and a regression asserts that an unrelated database retains its journal and schema. Published snapshots use a same-directory hard link so they need a destination filesystem with hard link support.

The clean Windows checkout of the preceding manual checkpoint at `5b76413` passed frozen install, lint, typecheck, architecture, integration and Chromium. Linux CI remains pending. The current integration suite ran four tests and the browser journey ran one. These checks do not establish full G1, native format import/roundtrip, or release acceptance.

Browser artifacts after recovery controls were added:
- `artifacts/manual-slice/editor.png` — `d53042b20e6182da926f4179d93dd2542ddd546d28fc9ce3d359ec6da0399a57`.
- `artifacts/manual-slice/presenter.png` — `7a6675a2172eb27a8e4a5a5e9a3352efca535d0c8edcd629e3348f7b918e7f5b`.
