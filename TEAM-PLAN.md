# Team plan

_The assignment doesn't define this file. My reading: how I'd take Mini Halo to production with a small team. Team size and timings are assumptions to discuss._

## Where we start

**Built:** all must-haves, live config updates, the reel, mobile layout and keyboard shortcuts in Halo, an automated accessibility pass, permission tests, e2e tests and CI.

**Stand-ins to replace before real users:**
- Sign-in is mocked: the token is the user id.
- One SQLite file, and live updates inside one server process.
- One public sample video on a site we don't control. "Clip download" is only a link to a time range.

## Team (assumed: 3 FE + 1 BE/platform)

| Stream | Owner | Weeks 1–2 | Weeks 3–4 |
|---|---|---|---|
| Platform & auth | BE | Real sign-in, Postgres, a staging deploy from CI | Redis pub/sub behind `events.ts`, video hosting, server-side clips that check the download toggle |
| Halo player experience | FE 1 | Clear message when a video fails, testing on real phones and with a screen reader | Share link for a reel, captions |
| Halo coach tools | FE 2 | Edit and delete notes, warn when someone else changed the same moment (`updatedAt`) | Fix several moments at once, season view per player |
| Admin & data ops | FE 3 | CSV import with row-by-row errors, bulk edit | Pagination, audit filters, a screen for reading coach notes |

**Order:** real sign-in and staging come first, because nobody outside the team can use the app without them. CSV import is next: typing in 60+ moments a game by hand doesn't scale.

**Needs a decision first: roles per team.** Today a person has one role everywhere, so nobody can play for one team and coach another. Changing that touches every permission rule. I'd ask product whether it's needed before real sign-in is built on top of it.

## How we'd work

- `packages/shared` owns the contracts (zod). API changes start with a schema PR.
- Permission rules live only in `policy.ts`. Every change to one comes with a test and two reviewers.
- One owner per stream, with a reviewer from another stream, so nobody is the only person who knows an area.
- `CLAUDE.md` is updated in the same PR as the convention it describes.
- AI-assisted PRs: the author can explain every line. Reviewers check policy, migrations and tests first.
- "Done" means tried as a user would, not only green tests. Our sample video was dead for a while with every test passing (see AI-NOTES.md).

## Risks

| Risk | What we do about it |
|---|---|
| UI and API disagree on permissions | The API always decides, and tests call it as each role. Next: the UI reads what a user may do from `/me` instead of checking roles itself. |
| Live updates at scale: one change makes every open tab refetch | Redis to share events between servers, short random delays before refetching, and measuring before adding more. |
| An open live connection keeps the teams the user had when it connected | Reload the user's teams when their membership changes. Data is already safe: it is checked on every request. |
| Auto-detected moments are often wrong | Measure how often coaches fix them, and send the fixes back to the detection team. |
| We depend on a third party for video | Host our own files, and alert when one stops loading. |
