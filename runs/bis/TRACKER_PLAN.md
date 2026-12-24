# BiS run tracker (TUI): implementation plan

A LiveSplit-style terminal view of timed BiS runs. It is read-only: it reads `bots/<bot>/run*/` files
and the public HTTP endpoints, and never opens a game controller connection.

Run it with `nix develop -c bun bots/shared/tracker/tracker.ts [bot] [--vs <runId|best|sob|none>] [--once]`.

## 1. Data flow

```
runlog.ts (already running, 10 s) ──► bots/<bot>/run/{meta.json, events.jsonl, live.json, runlog.pid}
                                               │ fs.watch + 2 s stat fallback
                                               ▼
     runcore.ts (shared with runreport.ts) ── loadRun(dir) → segments, offsets, rows, activity
                                               ▼
     model.ts ── comparison run, splits, deltas, gold, best possible time
                                               ▼
     live.ts ── current tick estimate (extrapolated), health ──► render.ts (10 fps ANSI)
                     ▲
     HTTP (read-only): /status/<bot> every 5 s; /state/<bot>?password= every 2 s ONLY if the recorder is down
                       /api/hiscores?category=0 every 60 s while offline (logout cross-check)
```

- **Run discovery:** glob `bots/*/run*/meta.json` and keep `category == "bis"`. The "current" run is the one
  named on the command line, or else the run whose `live.json` was updated most recently.
- **Reload rules:** `events.jsonl` is append-only, so the tracker remembers its byte offset and reads only the new
  lines. When an `anchor` event arrives (it can change past offsets), it recomputes the whole run.
  `live.json` is re-read every time it changes, and other runs' files are re-read every 60 s.
  Parse errors from a partial write are ignored, and the tracker reads the file again on the next change.
- **Shared logic:** move the segment-offset, row-building, `hms` and activity code out of `runreport.ts` into
  `bots/shared/runcore.ts`. Then `runreport.ts` keeps only its printing code. Check that its output on
  `bots/CDN4GNThA/run` is byte-identical before and after the move.
  runcore also exports `chargedAt(run, seg, tick)`, which the live timer needs, and the mark for each row
  (`''` exact, `*` chained estimate, `<=` upper bound, `~` backfilled).

## 2. The live timer (smooth between 10 s polls)

In-game time = `offset(currentSeg) + tick - startCharged`, in ticks × 0.4 s.

- On each live sample, store `(tick, wallMs)`, with `wallMs = live.updated - stateAgeMs`.
- On each render frame (100 ms), while the client is online: `estTick = tick + (now - wallMs) / 400`.
  The display shows tenths of a second, the way LiveSplit does, even though one tick is 0.4 s.
- **Never run backwards:** if a new sample is behind the displayed value, slow down (advance at 0.5×) until the two
  agree. Only a jump of more than 30 s, such as a new anchor, snaps the timer at once.
- **Cap the extrapolation** at 25 s past the last sample. After that, the timer freezes and turns
  grey with a `STALE` tag: no data means no claim.
- **Segment change:** a new `seg_start` in events.jsonl, or a `live.tick` lower than the previous one, means a relog.
  The new segment is chained (+6 ticks) and shown as an estimate (`*`) until it is anchored.

## 3. Splits

| Split | Time = first in-game tick at which… |
|---|---|
| Melee | all 9 melee targets are owned (milestone `bis:melee`) |
| Ranged | all ranged targets are owned (`bis:ranged`) |
| Magic | all magic targets are owned (`bis:magic`) |
| **Total** | `bis:all`. It becomes **official** when the hiscore `playtime` after the level-up-then-logout confirms it (see the CDN4GNThA final-split method) |

The three styles are worked on in parallel, so the splits are **cumulative completion times, not segments**.
The rows are sorted by the comparison run's order. A split the current run completes is moved to its real place.

- **Delta:** `current split time − comparison split time`. Behind is shown as `+` in red, ahead as `−` in green.
- **Live delta** for the split in progress: once the current time passes the comparison's time for that split, show
  the growing `+delta` (LiveSplit behaviour). Before that, show the comparison time greyed out.
- **Gold split:** a split whose time beats the best time any run has ever had for that milestone.
  The cell turns gold.
- **Best possible time** (the analogue of Sum of Best, for parallel goals): `max(best-ever melee, best-ever
  ranged, best-ever magic)`. This lower bound treats each style as if it went as fast as its best run.
- **Best possible remaining** for this run: `max(now, best-ever time of each unfinished style)`. If this is
  later than the comparison's total, the PB can no longer be beaten on the splits recorded so far.
- **Item sub-splits** (toggled with `i`): one row per BiS target, timed from its `item` event, with the same
  delta and gold rules. This is where most of the detail is, because the style splits are only four rows over 50+ h.

## 4. Comparing against the fastest run

- **The fastest run** is the run with the lowest `bis:all` time, of any `kind` (research runs count; the record
  to beat is the fastest run of any kind).
- **While no run has finished** (now, with run 1 still in progress): the comparison is the run with the most
  splits done, matched split by split, and the header says `vs CDN4GNThA-bis1 (unfinished)`.
- **Comparisons cycled with `c`:** the fastest run → best splits (the best-ever time of each split, from any run)
  → each other run by name → none.
- Times marked `*`, `<=` or `~` in the comparison run keep their mark in the delta cell, so an upper-bound
  time is never mistaken for an exact one.

## 5. Estimates and gaps

| Situation | Detected by | Display |
|---|---|---|
| Client offline (logged out) | `/status` not `inGame`, or `live.json` older than 30 s while the recorder pid is alive | Timer frozen, `PAUSED (offline 12m)`. In-game time does not run while logged out, so this is correct |
| Logged in, but no script running or an idle bot | `live.script` is null, or `idleSec > 120` | Timer keeps running (ticks are still charged), with a yellow `IDLE 4m` badge |
| Recorder down | `runlog.pid` not alive, or `live.json` older than 60 s while `/status` is in game | Red banner `RECORDER DOWN: restart runlog.ts`. Read `/state` directly (2 s) to keep the timer going, and mark the time `*` |
| Current segment not anchored | runcore mark | Timer prefixed `*`, footer shows `seg 3 chained, est. error up to +N s, calibrate after next logout` |
| Partial history (recorder started late) | items marked `preexisting` | Split shown as `<=` |

- **Hiscore cross-check while offline:** if the account's hiscore `playtime` (category 0, cached for 5 min) is
  higher than the tracker's estimate at logout, show the gap: `hiscore says +38 s`. The tracker never writes
  anchors itself; `runlog.ts --calibrate` stays the only writer.

## 6. Screen layout (80×24 minimum, wider terminals add columns)

```
 BiS run  CDN4GNThA-bis1 (research)        vs  NewBot-bis2 (fastest)      ● online
 ─────────────────────────────────────────────────────────────────────────────────
  Split            Time            Δ vs comparison     Best ever
  Ranged          *31:12:40.0     −2:03:11 ◆gold       31:12:40
  Magic             —   (live)    +0:41:05             55:30:12
  Melee             —              (48:10:00)          48:10:00
  ─────────────
  Total             —              (61:02:44)          61:02:44
 ─────────────────────────────────────────────────────────────────────────────────
                                              *  56:31:07.4
  Best possible  55:30:12     Best remaining  58:40:00    Pace  +0:41 (PB in danger)
 ─────────────────────────────────────────────────────────────────────────────────
  Missing 18/27: melee whip, unholy book, d chain, d legs, rune boots, cape of leg…
  Now: thieve.ts  HP 19/99  food 27  free 0  coins 7.1k + bank 36.8k  Falador
  Last: 23:13 level Thieving 99 · 22:41 death #5 · 22:17 seg 3 start (chained)
 ─────────────────────────────────────────────────────────────────────────────────
  [c]ompare [i]tems [a]ctivity [e]vents [r]un [?]help [q]uit   seg 3* · 2/4 anchored
```

The big timer is drawn with block digits when the terminal has at least 14 rows to spare, otherwise on one line.
The main panel can be swapped with the keys below: items, activity breakdown, event log.

## 7. Keyboard controls

| Key | Action |
|---|---|
| `q`, `Ctrl-C` | quit (restores the terminal) |
| `c` / `C` | next / previous comparison |
| `r` / `R` | next / previous run to display (for side-by-side bots) |
| `i` | toggle item sub-splits |
| `a` | activity panel: time by activity, compared with the comparison run |
| `e` | event log (scroll with `j`/`k`/PgUp/PgDn) |
| `m` | toggle `*`/`<=`/`~` mark legend and error bars |
| `f` | force reload of all files |
| `?` | help overlay |

## 8. TUI library

**Plain ANSI plus `picocolors`, which is already in node_modules.** No new dependency is needed, and the code
is about 250 lines. What it takes:

- alternate screen (`\x1b[?1049h`), hidden cursor, `process.stdin.setRawMode(true)`
- `SIGWINCH` / `process.stdout.on('resize')`
- a frame buffer that rewrites only the lines that changed, which avoids flicker at 10 fps
- cleanup on `exit`, `SIGINT` and uncaught errors

The alternatives were turned down:

- **Ink** (React) works under bun, but adds React and a reconciler for one screen.
- **blessed / neo-blessed** are unmaintained and have terminfo quirks under bun.
- **OpenTUI** is bun-native but early, and needs a Zig native build that is awkward inside the nix shell.

Check raw mode under `nix develop -c bun` in step 4. If it misbehaves, the fallback is `--once` mode.

## 9. File layout

```
bots/shared/runcore.ts            shared run model (extracted from runreport.ts)
bots/shared/runreport.ts          unchanged CLI, now imports runcore
bots/shared/tracker/tracker.ts    entry: args, main loop, key dispatch
bots/shared/tracker/model.ts      discovery, comparisons, splits, gold, best possible
bots/shared/tracker/live.ts       file watching, HTTP polling, tick extrapolation, health
bots/shared/tracker/render.ts     ANSI frame buffer, panels, big digits
bots/shared/tracker/*.test.ts     bun test on fixtures
bots/shared/tracker/fixtures/     a copy of CDN4GNThA's run files plus a synthetic finished "run 2"
```

These go in `bots/shared/` because the tracker is generic across bots. bots/<bot>/ is gitignored, so it is not used.

## 10. Build steps (in order)

| # | Step | Effort |
|---|---|---|
| 1 | Extract `runcore.ts`; check that runreport.ts output is unchanged | 1 h |
| 2 | `model.ts`: discovery, fastest-run choice, splits, deltas, gold, best possible, best remaining; unit tests on fixtures (including an unfinished comparison run and `<=`/`*` marks) | 2 h |
| 3 | `live.ts`: tail events.jsonl, watch live.json, poll /status, recorder health, extrapolation with slew and cap; fake-clock tests | 1.5 h |
| 4 | `render.ts` + `tracker.ts`: alternate screen, diff renderer, main layout, resize, cleanup | 2 h |
| 5 | Keys and alternate panels (items, activity, events, help) | 1 h |
| 6 | Gap handling: offline pause, idle badge, recorder-down fallback to /state, hiscore cross-check | 1 h |
| 7 | `--once` text mode (the same model printed once; for agents and pipes) | 0.5 h |
| 8 | Try it live next to CDN4GNThA's recorder, write a README section, add a line to learnings/run-tracking-plan.md | 0.5 h |
|   | **Total** | **≈ 9.5 h** |

## 11. Suggestions (ranked by usefulness)

1. **Suggestion: health alerts.** Ring the terminal bell, and optionally `notify-send`, on: idle > 120 s, offline,
   recorder down, death, or HP below 30% in combat. The user dislikes idle bots, and a timer is worth little if
   nobody notices that a run stalled.
2. **Suggestion: item sub-splits by default** once a fresh run with full history exists. Style splits are too
   coarse to show where time is lost.
3. **Suggestion: pace and projection.** Projected finish = the comparison's total + the current delta, plus
   "PB still possible?" from the best remaining time.
4. **Suggestion: `--once` / `--json` output,** so the lead and driver agents read the same numbers the user sees,
   with no second implementation.
5. **Suggestion: activity comparison.** Per-activity time (thieving, slayer, travel, idle, dead…) next to the
   comparison run at the same point, which shows *why* the run is behind.
6. **Suggestion: event feed with in-game timestamps** (levels, quests, deaths, items, labels, segment changes).
7. **Suggestion: a calibration prompt.** After a logout, the tracker shows "now run
   `runlog.ts <bot> --calibrate` in 5 min" and counts down the API cache.
8. **Suggestion: race view.** Several active runs on one screen, one column per bot, with each bot's delta.
9. **Suggestion: history file** (`runs/bis/history.json`: final splits per run) and an optional LiveSplit
   `.lss` export.
10. **Suggestion: sparklines** of bank+coins and total level against the comparison run, from the snapshots.
