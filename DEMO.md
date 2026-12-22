# Demo script (10 minutes)

The brief's demo: _"Sign in as admin, then coach, then player. Change a setting in Admin and show it land in Halo."_

**The story:** the detector credited a made shot to the wrong player. The coach fixes it and the player sees it count, live. Then Admin changes a setting and the player's open screen changes with no reload.

## Before you start (5 minutes before)

1. Reset the data so the numbers below match: `pnpm seed`, then `pnpm dev`.
2. Open three windows side by side. Halo keeps one sign-in per browser, so the player needs a private window:

| Window | URL | Sign in as |
|---|---|---|
| A: normal window | http://localhost:5174 (Admin) | Ada Admin |
| B: normal window, new tab | http://localhost:5173 (Halo) | Coach Avi |
| C: private (InPrivate / Incognito) window | http://localhost:5173 (Halo) | Noa Hawks |

3. Check you're online: the video streams from archive.org. Play a few seconds of any game once, so it starts quickly later.
4. Zoom the browser to about 125% so people in the room can read it.

## 1. Admin: the control plane (1.5 min) · window A

1. **Games & moments:** "24 games and about 1,500 moments, so the list's speed is real." Use the team filter.
2. Open the game dated **2026-10-04, Tel Aviv Hawks vs Haifa Waves**. "Every moment is editable in place: time, type, player, assist, status." Leave this page open: you'll come back to it.
3. **Teams & people:** athletes with jersey numbers and positions, coaches, "invite an existing user", and each team's branding.
4. **Halo config:** global settings, plus a team that can override each one or inherit it. Don't change anything yet.

> Say: "Everything Admin does goes through one write path on the server. It saves the change, records it in the audit trail and announces it to open apps."

## 2. Coach: fixing the detector (3 min) · window B (Coach Avi)

1. **Games:** "The coach sees only their own team's games." Open the **75–70 game vs Haifa Waves** (the Hawks play them several times, so go by the score).
2. Click the **made shot at 0:34** (Eli Hawks): the video jumps there and plays.
   It already has two notes: one to the whole team and one only to Eli.
3. Filter **type: Made shot**, then **player**, then back to all.
4. Press `j` / `k` to step through moments and `space` to pause. "Coaches review 60+ moments a game, so the keyboard matters."
5. **The fix:** click the **made shot at 2:45** (Dana Hawks). "The detector got the player wrong."
   Under **Fix**, change the player to **#4 Noa Hawks**. The moment now shows a **Fixed** label, and so does **Yoni Hawks’ assist at 2:43**: "a shot and its assist are linked, so fixing one keeps the other in step."
6. Add a note: _"Great cut, this one's yours."_, share with **Noa Hawks**, then **Add**.
7. Scroll down to the **per-player summary**: Noa now has 1 made shot.
8. **Roster:** the whole team, with a link to each player's stats.
9. Switch to **window A** (Admin, same game): the shot at 2:45 and the assist at 2:43 both say **fixed**, **Coach Avi**. "No reload. The coach's fix went straight to Admin."

## 3. Player: their own highlights (2.5 min) · window C (Noa Hawks)

1. **Games:** the same team's games. Open the **75–70 game vs Haifa Waves**.
2. Click the **made shot at 2:45**: it's credited to Noa now, with the coach's note.
   Click **0:34**: Noa sees the team note, but not the note the coach left only for Eli.
3. **My moments:** every made shot and assist across all of Noa's games (67, including the fixed one). Press **Play reel**: clips play back to back.
4. **My stats:** made shots and assists per game, with totals. "The fix you just saw counts here too."
5. Go back to **Games**, open the **75–70 game** again, and leave it open for the next part.

## 4. A setting lands in Halo, live (2 min) · windows A and C side by side

1. **A → Halo config**, scope **Team: Tel Aviv Hawks**.
2. Untick **Inherit from global**, untick **Rebound**, then **Save**.
   **C:** the rebounds disappear from Noa's moments, 35 → 22, and Rebound is gone from the type filter. No reload.
3. **A:** set **Player stats page** to **Off**, then **Save**.
   **C:** the **My stats** tab disappears.
4. **A → Teams & people:** change the Hawks' colour, then **Save branding**.
   **B and C:** both Halo windows change colour.
5. **A → Audit trail:** each of these changes, with who made it and when.

> Say: "The server only says _what_ changed, never the data. Each app then reloads that part through the same permission-checked API, so the live channel can't leak anything."

## 5. Close (1 min)

- "Permissions are enforced in the API, not only hidden in the UI." Paste this in a terminal:

```powershell
curl.exe -H "authorization: Bearer p-hawks-1" localhost:3001/api/games/g-4
```

  It returns **403**: a Hawks player asking for a Waves vs Lions game.

- Hand over to the architecture section.

## If something goes wrong

| Problem | Fix |
|---|---|
| Video stays black | Check the internet connection, or press play once and wait a few seconds. |
| Numbers don't match | You skipped `pnpm seed`, or an earlier rehearsal changed the data. Run `pnpm seed` again; it works while `pnpm dev` is running. |
| A Halo window shows the wrong person | Both Halo windows are in the same browser session. Open the player in a private window. |
| A change doesn't appear | Look for the green **Live** dot at the top of Halo. If it's grey, reload that window once. |

After the demo, run `pnpm seed` to undo the changes.
