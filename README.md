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

`pnpm e2e` runs the Playwright test that proves an Admin config change reaches an open Halo tab with no reload. It starts its own API and apps on ports 3101/5273/5274 with a fresh database in `e2e/.data`, so it never touches your dev servers or data. First time: `pnpm exec playwright install chromium`.

**Halo keyboard shortcuts** on a game: `j` / `k` next / previous moment, `space` play / pause.

### Seed users

Sign-in is mocked: pick a user from the list. The API still loads that user and checks every request.

| User | id | Role |
|---|---|---|
| Ada Admin | `u-admin` | admin |
| Coach Avi | `c-hawks` | coach, Tel Aviv Hawks |
| Noa Hawks | `p-hawks-1` | player, Tel Aviv Hawks |
| Coach Michal | `c-waves` | coach, Haifa Waves |
| Omer Waves | `p-waves-1` | player, Haifa Waves |

3 teams, 6 players each, 6 games (4 per team), ~63 moments per game, all on one public sample video.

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

Events carry ids only, never data, so the stream can't leak anything the REST endpoints wouldn't return.

### Permissions

All rules are in `apps/server/src/policy.ts`. Moment visibility is turned into SQL rules (`momentRules`) so hidden rows never leave the database. Tests in `apps/server/test/permissions.test.ts` call the API as each role, the way someone using curl would.

## Decisions and assumptions

- **Config scopes:** effective = defaults ← global ← team, field by field. A team row stores only its overrides; `false` and `[]` are real values, not "missing".
- **Own team only:** players and coaches see only their team's moments in a game, not the opponent's.
- **Wrong moments:** hidden from players, shown struck-through to coaches.
- **Coach fixes:** limited to player, type, assist and status. Changing the clip time is admin-only. A coach edit sets status `fixed` and `fixedBy`.
- **Assists:** the seed tags a pass as its own `assist` moment (as a detection pipeline would), and also sets `assistById` on the made shot. Stats count `assist` moments.
- **Stats for players:** counts for types the Admin hid come back as `null`.
- **Branding** lives on the team (name, colour, logo). Config holds moment types and feature toggles.
- **Model changes** from the suggested model: `endSec` (reels, clips), `updatedAt` on moments, `createdAt` on notes, `position` on users, memberships as a table, plus an `audit` table.
- **Clip download** is a media-fragment link to the clip range. Real clipping needs a server-side job.
- **Why Hono:** small, TypeScript-first, built-in SSE helper, `app.request()` lets tests run without a server.
- **Why SQLite:** real queries and transactions with zero setup.
- **Native `<select>` instead of shadcn's Radix Select:** accessible, gives phones the OS picker, and tests can `selectOption` directly. The rest follows shadcn/ui (copied components in `packages/ui`, its token names, CVA variants).
- **Mobile:** Halo only (players watch on phones). Admin is a desktop control plane; its tables scroll horizontally on small screens.

## Cut / next

- [x] shadcn/ui pass, mobile layout, keyboard shortcuts on the timeline
- [ ] CSV import and bulk edit in Admin; virtualised tables beyond a few hundred rows
- [ ] optimistic updates + conflict check on `updatedAt`
- [x] e2e test (Playwright) of the Admin→Halo live flow
- [x] CI (GitHub Actions: typecheck + test, and e2e in a parallel job; traces uploaded on failure)
- [ ] real auth (signed session / JWT with role claims), Postgres, Redis pub/sub behind `events.ts`
