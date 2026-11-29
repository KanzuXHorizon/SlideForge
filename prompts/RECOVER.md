# RECOVER

Read harness/state.json, BUILD_LOG, blockers, decisions, task/evidence files, git status/log/diff. Confirm last verified commit and exact tests; do not trust stale green status. Reproduce current blocker, select next smallest independent slice. Preserve user changes, do not erase partial work. Resume without redoing verified work unless invalidated. If budget/permissions blocked record exact next command and continue other safe work.

Follow AGENTS.md, applicable ADRs and spec/requirements.json. Do not infer completed tests from planned commands.
