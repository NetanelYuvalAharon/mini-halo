# Team plan

_Draft. The assignment doesn't define this file; my reading is: how I'd take Mini Halo to production with a small team._

## Team (assumed: 3 FE + 1 BE/platform)
| Stream | Owner | First 2–4 weeks |
|---|---|---|
| Platform & auth | BE | Real auth (SSO, role claims), Postgres, Redis pub/sub behind `events.ts`, CI/CD |
| Halo player experience | FE 1 | Reel, share links, mobile layout, accessibility pass |
| Halo coach tools | FE 2 | Bulk fix, notes threads, per-player reports |
| Admin & data ops | FE 3 | CSV import, bulk edit, virtualised tables, audit filters |

## How we'd work
- `packages/shared` owns contracts (zod). API changes start with a schema PR.
- Permission changes always come with a test in `permissions.test.ts`; reviewed by two people.
- Shared `CLAUDE.md` / context files kept up to date as part of the definition of done.
- AI-assisted PRs: author explains the diff; reviewers check policy, migrations and tests first.

## Risks
- Permission drift between UI and API → policy tests in CI, UI reads capabilities from `/me`.
- Live updates at scale → event fan-out via Redis; clients refetch with ETags.
- Detection-model noise → coach-fix data feeds back to the ML team.
