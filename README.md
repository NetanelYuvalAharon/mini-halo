# Mini Halo

[![CI](https://github.com/NetanelYuvalAharon/mini-halo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/NetanelYuvalAharon/mini-halo/actions/workflows/ci.yml)

An Admin panel and a Halo app sharing one API. Config saved in Admin reaches open Halo tabs live (SSE, no reload), and every permission is enforced in the API.

## Run

Requires Node 20+ and pnpm 10 (`corepack enable` on Node ≤24; Node 25+ no longer ships corepack, so use `npm i -g pnpm@10`).

```bash
pnpm install && pnpm dev
```

| App | URL |
|---|---|
| Halo (players, coaches) | http://localhost:5173 |
| Admin | http://localhost:5174 |
| API | http://localhost:3001/api |

`pnpm test` runs the unit and permission tests. `pnpm seed` resets the database (works while `pnpm dev` is running).

`pnpm e2e` runs the Playwright tests: an Admin config change reaches an open Halo tab with no reload, every page passes axe's accessibility checks at desktop and phone size, the main flow works with the keyboard alone, the controls under the pinned phone video are never covered by it, and the sample video really plays and seeks. It starts its own API and apps on ports 3101/5273/5274 with a fresh database in `e2e/.data`, so it never touches your dev servers or data. First time: `pnpm exec playwright install chromium`. The video test uses your installed Edge (Windows) or Chrome, because Playwright's own Chromium can't decode MP4.

**Halo keyboard shortcuts** on a game: `j` / `k` next / previous moment, `space` play / pause. They can be turned off under the moments list.

### Seed users

Sign-in is mocked: pick a user from the list. The API still loads that user and checks every request.

| User | id | Role |
|---|---|---|
| Ada Admin | `u-admin` | admin |
| Coach Avi | `c-hawks` | coach, Tel Aviv Hawks |
| Noa Hawks | `p-hawks-1` | player, Tel Aviv Hawks |
| Coach Michal | `c-waves` | coach, Haifa Waves |
| Tal Waves | `p-waves-1` | player, Haifa Waves |

3 teams, 6 players each, 24 games (16 per team), ~63 moments per game (about 1,500 in all), all on one public sample video (streamed from archive.org, so playback needs internet). That is the spec's "20+ games and 200+ moments" scale, so Admin's speed can be shown, not claimed. The six most recent games (`g-1`…`g-6`) are the ones the tests and the demo use.

**Try it with curl** (a player asking for another team's game):

```bash
curl -H "authorization: Bearer p-hawks-1" localhost:3001/api/games/g-4   # 403
```

## Architecture

```
apps/server     Hono + SQLite (better-sqlite3). The only place data and rules live.
  src/policy.ts   every permission rule, as pure functions
  src/store.ts    SQL; applies policy "moment rules" in the WHERE clause
  src/audit.ts    single write path: change + audit row + event, in one transaction
  src/events.ts   in-process pub/sub → SSE
  src/routes/     thin HTTP handlers: parse (zod) → check (policy) → read/write (store)
apps/admin      React + TanStack Query. Control plane.
apps/halo       React + TanStack Query. Product.
packages/shared types, zod schemas, config merge, browser API client, event→query-key map
packages/ui     Tailwind v4 theme (shadcn tokens, --primary = team brand) + shadcn/ui-style components
```

### How config reaches Halo

1. Admin `PUT /api/config/t-hawks`.
2. `mutate()` writes the row, appends an audit entry and publishes `{type:"config.changed", teamId:"t-hawks"}`.
3. `/api/events` (SSE) forwards it to connected users on that team (and admins).
4. Each app maps the event to stale query keys (`staleKeys()` in `packages/shared/src/client.ts`) and invalidates them.
5. TanStack Query refetches through the normal, permission-checked endpoints, so the UI updates without a reload.

Every other write takes the same path. Here a coach fixes a moment:

```mermaid
flowchart TD
  A["Coach fixes the 2:45 shot<br/>PATCH /api/moments/:id"] --> B["mutate()<br/>save, syncAssist(), audit row: one transaction"]
  B --> C["bus.publish()<br/>{type: 'moment.changed', gameId, teamId}: ids only"]
  C --> D["GET /api/events (SSE)<br/>canReceiveEvent() for each connected user"]
  D -. "not on that team" .-> X["Event dropped"]
  D --> E["staleKeys() in each open tab<br/>moments, myMoments, stats, summary"]
  E --> F["TanStack Query refetches the API<br/>momentRules() filters in SQL"]
  F --> G["Screen updates, no reload"]

  classDef server fill:#EEEDFE,stroke:#534AB7,color:#3C3489
  classDef client fill:#E1F5EE,stroke:#0F6E56,color:#085041
  class B,C,D server
  class E,F client
```

Purple runs on the server; green runs in each open Admin or Halo tab.

Events carry ids only, never data, so the stream can't leak anything the REST endpoints wouldn't return.

### Permissions

All rules are in `apps/server/src/policy.ts`. Moment visibility is turned into SQL rules (`momentRules`) so hidden rows never leave the database. Tests in `apps/server/test/permissions.test.ts` call the API as each role, the way someone using curl would.

## Decisions and assumptions

- **Config scopes:** effective = defaults ← global ← team, field by field. A team row stores only its overrides; `false` and `[]` are real values, not "missing".
- **Own team only:** players and coaches see only their team's moments in a game, not the opponent's.
- **Wrong moments:** hidden from players, shown struck-through to coaches.
- **Coach fixes:** limited to player, type, assist and status. Changing the clip time is admin-only. A coach edit sets status `fixed` and `fixedBy`.
- **Assists:** a pass is its own `assist` moment for the passer (as a detection pipeline would tag it), linked to the made shot by `assistOf`, and the shot also has `assistById`. "My moments" and stats count `assist` moments. The API keeps the pair in step in the same transaction (`apps/server/src/assists.ts`): adding or fixing a shot's assister creates or moves its assist moment; removing it, retyping the shot or marking it wrong marks the assist `wrong` (never deleted, since notes may point at it); fixing the assist moment itself updates the shot.
- **Stats for players:** counts for types the Admin hid come back as `null`.
- **Branding** lives on the team (name, colour, logo). Config holds moment types and feature toggles. There is no global branding default: a team always has a name and colour (required when it's created), so a fallback would never be used.
- **Coach notes for players** ("Own, if the toggle is on"): with `notesToPlayers` on, a player reads notes shared with the whole team and notes addressed to them, on any moment of their team they can see. A note to one player is never shown to teammates. With the toggle off, players get no notes from the API at all; coaches always do.
- **Roles are per user, not per team.** "Invite a user to a team" adds an existing player or coach to the team in their current role. Being a player on one team and a coach on another would need a role on each membership; that touches every permission rule, so it's listed under next steps rather than half-done.
- **Clip download toggle** hides the clip link in Halo. It isn't enforced by the API because there is nothing to enforce: the clip is a time range of the game video, which the player can already watch. With real server-side clipping, the clip endpoint would check the toggle in `policy.ts`.
- **Model changes** from the suggested model: `endSec` (reels, clips), `updatedAt` on moments, `createdAt` on notes, `position` on users, `assistOf` on assist moments, memberships as a table, plus an `audit` table.
- **Clip download** is a media-fragment link to the clip range. Real clipping needs a server-side job.
- **Why Hono:** small, TypeScript-first, built-in SSE helper, `app.request()` lets tests run without a server.
- **Why SQLite:** real queries and transactions with zero setup.
- **Native `<select>` instead of shadcn's Radix Select:** accessible, gives phones the OS picker, and tests can `selectOption` directly. The rest follows shadcn/ui (copied components in `packages/ui`, its token names, CVA variants).
- **Mobile:** Halo only (players watch on phones). Admin is a desktop control plane; its tables scroll horizontally on small screens.

## Nice-to-haves: what I picked and why

All must-haves were done first. Then, on purpose:

| Picked | Why |
|---|---|
| Live updates, no reload (SSE) | It is the core promise ("change a setting and show it land in Halo"). Events carry ids only, so it reuses the checked endpoints and adds no new data path to secure. |
| Permission tests | Permissions are the main requirement; tests that call the API as each role are the cheapest proof. |
| Audit trail | Nearly free: every write already goes through `mutate()`, which writes the audit row in the same transaction. |
| Deep link to a moment (`?m=`) | Small, and makes "look at this moment" shareable between coach and player. |
| Auto-playing reel | "My moments" is the player's main feature; a reel is what makes it worth opening. |
| Per-player summary, notes to the whole team | Coaches' main jobs after a game; both fell out of queries we already had. |
| shadcn/ui pass | The brief says Halo is "where we expect the most care". A shared `packages/ui` keeps both apps consistent, and team branding flows into `--primary`. |
| Mobile layout (Halo) | Players watch on phones; a sticky video with the list underneath is the layout that matters most. |
| Keyboard shortcuts | Coaches reviewing 60+ moments a game; j/k + space is the fastest way through. |
| Accessibility pass | Halo is where the brief expects the most care, and Admin lets a team pick any colour, so readable text can't be left to luck: button text switches between white and black to stay at 4.5:1. axe and keyboard-only tests run in CI. Not covered: testing with a real screen reader, and captions for the sample video. |
| e2e test + CI | The e2e test proves the live Admin→Halo flow in a real browser, the one thing unit tests can't. CI runs it, typecheck and tests on every push. |

**Cut, and why:**
- CSV import and bulk edit: real work (parsing, validation, partial failures) that doesn't change what the demo proves. First item for an Admin/data-ops owner (see TEAM-PLAN.md).
- Roles per membership (player on one team, coach on another): touches every permission rule; needs its own change with tests.
- Share link for the reel, deployed URL: presenting runs locally, and the deep link covers most of the sharing need.

**Next:**
- [ ] optimistic updates + conflict check on `updatedAt`
- [ ] server-side pagination/virtualised tables past a few thousand rows
- [ ] real auth (signed session / JWT with role claims), Postgres, Redis pub/sub behind `events.ts`
