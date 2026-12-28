# Test results (2026-12-28, branch ui-polish, visual pass)

Lens Studio 5.26.0 Preview, rooms Colorful Home and Sunlit Room. Nothing was run on a device.
Earlier rounds (including `freeze-v1`) are in this file's git history.

## This build

Visual changes only; the route rules and numbers are as before.

- Panel and gear sit 0.5 cm inside the top and left edges of the display area, at 100 cm.
- Panel padding and gaps are 1 cm, the panel is 17 cm wide, "Check an item" is as wide as the two
  age pills, and the chosen age is near-white with dark text.
- The header is "N surfaces" large over "Reachable by climbing" small. The line under the gear is
  "Can climb onto N", or "Nothing to climb" for zero.
- "up N cm (limit N)" and "hands reach N cm" are one two-line label beside the badge of the step
  being looked at.
- A badge that the display edge would cut is hidden.

### Backplate: not made less see-through

A more solid (brighter) backplate was tried. On an additive display it lowered the contrast of the
white text in Sunlit Room, so it was taken back. Contrast measured on screenshots:

| White text on | Before this round | Brighter backplate (rejected) | This build |
|---|---|---|---|
| Age pills | 2.54 | 2.32 | 2.54 |
| "Check an item" | 2.55 | 2.34 | 2.57 |
| Header | 3.70 | 3.00 | 3.95 |

The backplate is now slightly more see-through than before this round.

## Results

Unit tests (`node --test tests/route.test.ts`): **38 of 38 pass**.

LEAF, on the final code: all **35 of 35 scenarios passed in each room**, some only on a re-run
(below). `shot_*`, `video_18`, `video_24`, `map_shot_*` and `survey` set up pictures or print
surfaces; a pass means they ran to the end.

| Scenarios | Colorful Home | Sunlit Room |
|---|---|---|
| m1_map | pass on 2nd run (hang) | pass |
| m2_levels, m3_age, m4_move | pass | pass |
| m5_check | pass | pass on 2nd run (see below) |
| m7_corner, m8_minimise | pass | pass |
| c0_basic_flow, c2_climb, c2_early_pinch, c3_age | pass | pass |
| c4_move_restore, c4_out_of_view_arrow, c5_hide_again | pass | pass |
| video_spot, video_18, video_24 | pass | pass |
| shot_18, shot_24, shot_36, shot_move_button, shot_moved_away | pass | pass |
| shot_within | pass | pass (after a wrong camera pose) |
| map_shot_12, 24, 36; map_shot_gear_12, 18, 24, 36 | pass | pass |
| map_shot_18 | pass | pass on 2nd run (hang) |
| map_shot_labels, map_shot_check, map_shot_moved, survey | pass | pass |

### Gear line change, run afterwards

The 35 above ran before the line under the gear changed to "Can climb onto N". After that change
only the scenarios that show the gear were run again, without refreshing the Preview first:
`m8_minimise` and `map_shot_gear_12`, `18`, `24`, `36`. All passed in both rooms (re-runs below),
and the line fits under the gear in all 8 screenshots. No test file changed: `m8_minimise` works
out the expected line with the same function as the Lens, so it does not check the wording.

### Failures and re-runs

- **map_shot_gear_12, Sunlit Room, once** (gear line change): "every climb drawn" timed out after
  10 s. The next run hung and the one after passed. Cause not found.

- **m5_check, Sunlit Room, once:** "the same surfaces" after Check an item. Expected 18,3,8 and got
  18,23,3,8: a 59 cm patch appeared during the check. Passed unchanged on the next run.
- **shot_within, Sunlit Room, once:** run from the wrong camera pose. Passed from the right one.
  The same happened to `video_18` and `video_24` in Colorful Home on earlier code.
- **video_spot, Colorful Home, once** (earlier code in this round): "route to finish walking" timed
  out after 25 s. Passed on two later runs. Cause not found.
- **m8_minimise, twice** (earlier code in this round): "Per frame rate limit exceeded". The log did
  not name the call; the likely one was measuring the answer's width every frame while minimised.
  It is now measured only when the text changes, and m8 has passed on every run since.

### Hangs: cause not proven

The preview stopped advancing and the run ended only at its time limit or when cancelled. All were
on the first run after a recompile, a room change or a Preview refresh (the first one below was
during an interrupted run around a recompile). No test was changed for this. Rule used: run a room's first test once
more, and stop only if it hangs again.

| Start to end (2026-12-28) | Room | Scenario | Ended by | Next run |
|---|---|---|---|---|
| 00:16:15 to 00:26:15 | Colorful Home | m8_minimise | 600 s limit | pass later |
| 01:07:57 to 01:09:04 | Colorful Home | map_shot_12 | cancelled by a refresh | hung (next row) |
| 01:09:05 to 01:14:05 | Colorful Home | map_shot_12 | 300 s limit | pass, after restarting Lens Studio |
| 01:24:07 to 01:29:07 | Sunlit Room | m1_map | 300 s limit | pass |
| 01:39:53 to 01:44:53 | Sunlit Room | map_shot_18 | 300 s limit | pass |
| 01:59:37 to 02:04:37 | Colorful Home | m1_map | 300 s limit | pass |
| 03:00:56 to 03:04:13 | Colorful Home | count check (temporary) | Lens Studio closing | not run |
| 17:41:06 to 17:45:06 | Colorful Home | count check (temporary) | 240 s limit | hung (next row) |
| 17:45:15 to 17:49:15 | Colorful Home | count check (temporary) | 240 s limit | not run |

| 17:53:21 to 17:58:21 | Sunlit Room | m8_minimise | 300 s limit | pass |
| 18:02:29 to 18:07:29 | Colorful Home | map_shot_gear_12 | 300 s limit | pass |
| 18:09:16 to 18:14:16 | Sunlit Room | map_shot_gear_12 | 300 s limit | pass |

The three "count check" rows were runs of a temporary surface-count scenario. The last two of them
each followed a Preview refresh, and logged no output and no error. The three rows after them came
with no refresh, each on the first run after a room change, so leaving the refresh out does not
stop the hangs.

### Tests changed (only where something moved or its text changed)

- `m2_levels`: the step label is now expected 5 to 18 cm from its badge (was 19 to 25 cm above the
  surface), whole on the display, with both lines.
- `m3_age`: the label text now includes the "up N cm (limit N)" line.
- `m7_corner`: the inset is 0.5 cm (was 2 cm).

## Click bug: panel buttons (2026-12-28)

**Cause.** The panel's background blocker had `fitVisual` left on, so its collider was a default
15 cm cube instead of a slab behind the buttons. A pointer ray hit the cube first (at 99.13 cm, the
button's collider at 105.17 cm). The fix is in `Panel.ts`: `fitVisual = false` and a sized slab.

**Test.** `m9_pointer` clicks through the preview's own mouse interactor (screen position, camera
ray, first collider hit). Only the operating system's mouse event is stood in for. The other tests
press buttons in code and never cast that ray.

Sunlit Room only. Colorful Home is not run.

| Control | Old code | Fixed |
|---|---|---|
| 12, 18, 24, 36 mo (map) | 0/5 | 5/5 |
| minus | 0/5 | 5/5 |
| gear | 0/5 | 5/5 |
| Check an item | 0/5 | 5/5 |
| Back to map | 0/5 | 5/5 |
| Move this away (not behind the blocker) | 5/5 | 5/5 |
| 12, 18, 24, 36 mo (Check mode) | not run | not run |

The Check-mode rows were added to the test after its last completed run.

**Physical mouse (checked by hand, 2026-12-28):** after restarting Lens Studio, every control
responded on one click in both rooms. One background click through computer use did change the age (12 mo), but that
method sends no mouse movement before pressing, so it cannot count clicks.

**Hangs.** Each `m9_pointer` run below logged the lens loading and then nothing: the scenario did not
start. Cause not proven.

| Started (2026-12-28) | Room | Next run |
|---|---|---|
| 19:10:13 | Sunlit Room | pass later |
| 19:18:30 | Sunlit Room | pass |
| 19:27:19 | Sunlit Room | hung (next row) |
| 19:34:01 | Sunlit Room | not run: stopped here |

## Known issue: m1_map blinks in Sunlit Room (2026-12-28)

`m1_map` sometimes fails with "surfaces blinking": the scan loses a small patch for 3 s and its
drawing is taken off the map. At the documented camera pose it passed **4 of 5** runs on the
fixed-panel code (`a950cb6`) and **5 of 5** on `freeze-v1`. Cause not found. The test is unchanged.
It did not fail this way in this round, which is too few runs to say it is gone.

## Screenshots, judged by eye

Each room at 12, 18, 24 and 36 months, panel open and gear only, compared with the previous set.

- Each shot is a separate scan, so surface counts differ between shots and from the previous set.
- The step label can still be crossed by an arc or a surface outline, most in Colorful Home. It
  stays readable; the old labels were crossed too.

## Limits of these tests

- The tests read the Lens's state and object positions. Looks and legibility were judged from
  Preview screenshots, not on glasses. Sound was not heard.
- Pinches are driven by scripted SIK interactors, not a hand or mouse.
- Neither room has a level 3 climb, or a surface that only one age can reach.

Spots and camera poses: test-spots.md.
