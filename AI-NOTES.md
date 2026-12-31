# AI notes

## Tools and workflow
- Tools: Claude Code (desktop app, Claude Opus 5.5) for planning, edits, running commands; its built-in browser pane for visual checks at desktop and 375px widths; Playwright for the e2e.
- Loop: spec → ask the AI for a plan → review → implement in small slices → run `pnpm test` + `pnpm typecheck` → look at it in a browser → read the diff → commit. One commit per slice (see `git log`).
- Guardrail: the AI was told to ask before changing any permission rule. No rule has changed since the scaffold. Later, the role checks that sat outside `policy.ts` were moved into it with the same behaviour, and tests were added for them.

## Context files
- `CLAUDE.md`: architecture rules (policy layer, single write path, query-key conventions). Kept current: it now points at `packages/ui` and says where moment chip colours live.
- The assignment PDF, for scope and permission matrix.

## Where the AI went wrong (and how I caught it)
Examples from building the scaffold:
- **Seed vs. test assumption.** The seed picked "the first Hawks made shot" with `ORDER BY id`. Ids are strings (`m-10` < `m-2`), so the note landed in a different game than the tests expected. Caught by the notes tests; fixed by ordering on `game_id` + `start_sec`.
- **Wrong target in a UI smoke test.** The test changed "the first team card", but cards sort by name, so it edited the Waves instead of the Hawks and reported "live update failed". The audit log showed the save went to the wrong team. The lesson: check the test before blaming the code.
- **Scoped endpoints break labels.** `/teams` returns only your own teams (correct), so opponent names disappeared from the game list. Fixed with a names-only `/auth/teams` endpoint instead of loosening `/teams`.

From the Windows run and the UI work:
- **`pnpm seed` assumed POSIX file semantics.** It deleted `halo.db` and recreated it. On Windows the running API holds the file open, so `rm` fails with `EPERM`. Caught by running `pnpm seed` with `pnpm dev` up, as the README suggests. Fixed by resetting in place (`resetDb()` drops and recreates tables in one transaction), which works on every OS with the server running.
- **Setup docs were stale for current Node.** README said `corepack enable`, but Node 25+ doesn't ship corepack, so `pnpm` wasn't found on Node 26. Docs now say `npm i -g pnpm@10` on newer Node.
- **Editing a watched config in two steps.** The AI copied Halo's `vite.config.ts` into Admin and then `sed`-ed the port. Vite's watcher restarted Admin between the two commands, saw port 5173 (Halo's) with `strictPort`, and exited. The page looked like "Admin is down" with no code error. Fix: write config files in one step (write a temp file, then move it). The later config edits did this.
- **Stopping `pnpm dev` on Windows left orphans.** Killing the parent shell didn't kill the Vite/tsx child processes, so the next `pnpm dev` failed with "port in use". Found by listing the port owners (`Get-NetTCPConnection`) and stopping only those process trees by PID. The e2e uses Playwright's `webServer`, which kills the whole tree on Windows. Checked afterwards that nothing was left listening on 3101/5273/5274.
- **Sticky video that didn't stick.** The first mobile layout put `position: sticky` on the video inside the left grid column. On phones that column ends right after the moment detail, so the video scrolled away once the list began, which is exactly when you need it. Only caught by actually scrolling at 375px. Fixed with `max-lg:contents` on the column so the video's sticky parent is the whole page grid.
- **It blamed the test browser for a dead video.** Pressing space left the video paused, and `video.play()` said "no supported sources". The AI decided its browser couldn't decode the MP4, checked the shortcut with a spy on `play`/`pause`, and moved on. In fact the sample video's address returned 403, so no game video played for anyone: a broken must-have, hidden behind a plausible excuse. It came out many commits later, when a requirements check asked for the file with `curl`. Fixed by switching to a working copy, and `e2e/video.spec.ts` now plays it in a real browser. Lesson: "it's the environment" is a claim to test, not a conclusion.
- **An e2e that passed on its first run.** Green the first time is suspicious, so I made the code wrong on purpose: `staleKeys("config.changed")` returned `[]`. The test failed at the right line ("Expected 0 rebound rows, received 13"). Then I put the code back. Without that check the test might only have been passing by accident.

- **A requirement that "passed" a name check but not a behaviour check.** The first gap review matched features to the spec by name and called "My moments" done. A second pass exercised it: an admin added a made shot with an assister, and the passer's My moments and assist count didn't move (52 → 52). The seed modelled an assist twice (an `assist` moment for the passer plus `assistById` on the shot), and only the seed created the first one. Fixed by linking the two with `assistOf` and keeping them in step in the write path, with tests that fail when the sync is switched off. Lesson: review against the spec by doing the user's action, not by finding a matching screen.

- **Its own shortcut broke a button.** The AI made space play/pause everywhere in the moments list, so a keyboard user who tabbed to a moment and pressed space got play/pause instead of that moment. It had even been "verified" earlier, but only for play/pause. axe can't see this kind of problem; it took reading the handler as a keyboard user, and there is now a key-press test for it. In the same pass axe found links nested inside buttons and white text on the Lions' yellow, both written by the AI.

- **A written rule was not enough.** CLAUDE.md says routes never check roles inline, yet the stats, summary, My moments and moment-fix routes did. They are now in `policy.ts`. To show the move changed nothing, the new tests ran against the old code first, then the new code; breaking each moved rule on purpose makes a test fail.

- **It called a real bug cosmetic.** In the first live demo run, the pinned video covered the note's Add button. The AI listed it as a small issue with an on-stage workaround ("scroll up first"). In the second run the same thing hid the Play reel button, so the reel didn't start. Same cause both times: the video sticks to the top below `lg`, its controls sit below it in the page flow, and the browser doesn't know they're covered, so any scroll or focus could hide them. The earlier `scroll-mt` on the list items fixed this for one element only. Fixed for the whole page: the reel buttons are pinned together with the video, and `useStickyClearance` sets `scroll-padding-top` to the bottom of the pinned area. `e2e/pinned-video.spec.ts` checks what a click would actually hit; with the fix taken out it fails ("covered by `<video>`"). Lesson: when a workaround is needed on stage, it's a bug.

## Judgement calls the AI proposed and I kept
- shadcn/ui components are copied into `packages/ui` (the shadcn model), shared by both apps. `--primary` follows the team's `--brand`, so Admin branding reaches every button and focus ring.
- A styled native `<select>` instead of Radix Select: accessible, OS picker on phones, simpler tests.
- The e2e gets its own ports and database so running it never clobbers dev data or fights the dev servers for ports.
