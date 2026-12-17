# AI notes

_Fill in as you go; the reviewers will ask for real examples._

## Tools and workflow
- Tools: …
- Loop: spec → ask the AI for a plan → review → implement in small slices → run tests/typecheck → read the diff.

## Context files
- `CLAUDE.md`: architecture rules (policy layer, single write path, query-key conventions).
- The assignment PDF, for scope and permission matrix.

## Where the AI went wrong (and how I caught it)
Examples from building the scaffold:
- **Seed vs. test assumption.** The seed picked "the first Hawks made shot" with `ORDER BY id`. Ids are strings (`m-10` < `m-2`), so the note landed in a different game than the tests expected. Caught by the notes tests; fixed by ordering on `game_id` + `start_sec`.
- **Wrong target in a UI smoke test.** The test changed "the first team card", but cards sort by name, so it edited the Waves instead of the Hawks and reported "live update failed". The audit log showed the save went to the wrong team. The lesson: check the test before blaming the code.
- **Scoped endpoints break labels.** `/teams` returns only your own teams (correct), so opponent names disappeared from the game list. Fixed with a names-only `/auth/teams` endpoint instead of loosening `/teams`.
- …add yours
