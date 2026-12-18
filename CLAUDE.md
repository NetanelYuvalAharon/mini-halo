# Context for AI coding tools

Mini Halo: pnpm monorepo. `apps/server` (Hono + better-sqlite3), `apps/admin` and `apps/halo` (React 18 + Vite + TanStack Query + react-router + Tailwind v4), `packages/shared` (types, zod schemas, client helpers), `packages/ui` (Tailwind theme + shadcn/ui-style components, `@halo/ui`).

## Rules
- Every permission check goes in `apps/server/src/policy.ts` as a pure function. Routes call policy; never check roles inline in routes or rely on the UI.
- Moment visibility is applied in SQL via `momentRules()` → `store.queryMoments()`. Don't filter moments in JS after fetching.
- Every write goes through `mutate()` (`src/audit.ts`) so it is audited and broadcast. Pick an existing event type or add one to `HaloEvent` in `packages/shared/src/types.ts` and map it in `staleKeys()`.
- Request bodies are zod schemas in `packages/shared/src/schemas.ts`, parsed with `parseBody()`.
- Query keys use prefixes listed in `staleKeys()`: `me`, `teams`, `members`, `users`, `games`, `moments/<gameId>`, `myMoments`, `notes/<momentId>`, `stats`, `summary/<gameId>`, `config`.
- Any new permission rule gets a test in `apps/server/test/permissions.test.ts`.

- A made shot's assist is also an `assist` moment linked by `assistOf`. Any write that changes a moment's type, player, assister or status must call `syncAssist()` (`src/assists.ts`) inside the same `mutate()`.

- Accessibility: never hard-code white text on `bg-primary` (use `text-primary-foreground`) or use `text-primary` for text; teams pick any colour. Clickable table rows also need a real link inside. New pages get one `h1` and a line in `e2e/a11y.spec.ts`.

## Adding a moment type
1. Add it to `MOMENT_TYPES` in `packages/shared/src/types.ts` and a label in `MOMENT_LABEL` (`client.ts`).
2. Add a chip colour (`[data-moment="<type>"]`) in `packages/ui/src/theme.css`. Stats/summary columns if relevant.
Config, filters and policy pick it up automatically.

## Commands
`pnpm dev` · `pnpm test` · `pnpm typecheck` · `pnpm seed` (reset DB)
