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

## Footprints keep out of furniture (2026-12-28 to 29)

Rule in design-brief.md. The 10 cm margin applies when a route is planned; if the scan grows
afterwards, nothing drawn may be inside a surface outline. Unit tests: **47 of 47** pass.

### Changed answers (spot as x, height, z in cm)

| Room | Spot | Months | Before | After |
|---|---|---|---|---|
| Colorful Home | table (-67, 73, -359), also the arrow spot | 18, 24, 36 | 1 step, 43 cm chair | 2 steps, 37 cm chair then 72 cm table |
| Colorful Home | table (-55, 73, -350) | 18, 24, 36 | 1 step, 43 cm chair | 2 steps, 37 cm chair then 72 cm table |
| Colorful Home | low surface (0, 37, -285) | 12 | from the floor | no route |
| Colorful Home | low surface (0, 37, -285) | 18, 24, 36 | from the floor | climb, 1 step |
| Sunlit Room | sideboard (0, 37, -481) and (60, 37, -484) | 12 | from the floor | no route |
| Sunlit Room | sideboard, the same two spots | 18, 24, 36 | from the floor | climb onto the sideboard |

Sunlit wall spot (20, 140, -500): unchanged (no route at 24, climb at 36). The map reaches the same
surfaces as before in both rooms at every age. These were computed from one saved scan of each room;
a live scan can differ.

### m1_map: still fails more often than the old code

| Code | Colorful Home | Sunlit Room |
|---|---|---|
| Old (3c17ec5, separate copy) | 5 of 5 | 4 of 5 |
| Final | **1 of 5** | 4 of 5 |

**In Colorful Home m1_map passed 1 of 5, against 5 of 5 on 3c17ec5.** Surfaces were drawn after 2.4
to 4.0 s: **new since the footprint rule, not a known flaky failure.** One further run failed on "no
floor path" (no branch of the floor tree ends at the climb), cause not found.

No "taken away" failure in the 10 final runs (that was the condition for going back). The failures:

- Colorful Home, 3 runs: a surface drawn late (68 cm after 2.80 s; 43 cm after 3.97 s and 2.36 s).
  The limit is 2 s. Not seen in the old code's runs.
- Colorful Home, 1 run: "a branch of the floor tree ends at the climb" failed. Cause not found. It may
  be a climb that was kept although the scan grew over its start.
- Sunlit Room, 1 run: "#18 came back; #19 came back".

### m10_standing

3 of 3 in each room on the final code. Before the fix it failed 6 of 9 runs in Colorful Home. Two
causes, both reproduced: Check mode planned the walk once and did not look again as the scan filled
in, and the map reused a floor print without regard to which foot it was. The test was changed with
the rule: it now fails on a print inside an outline, not on one within 10 cm. **It does not check
where arcs start**, and a kept climb can start inside an outline.

### All other scenarios, final code

c0, m2, m3, m4, c2 (both), c3, c4 (both), c5, m5, m7, m8, m9, survey, video_18, video_24,
video_spot, shot_* and map_shot_* passed in both rooms. Three needed a second run:

- **m2_levels, Sunlit Room:** timed out on "every level drawn and settled". Passed on the next run.
- **m5_check, Colorful Home:** after Check and back, the map had one surface fewer (#21). Passed on
  the next run. Not seen in 5 runs of the old code.
- **c5_hide_again, Sunlit Room:** Lens Studio quit (below). Passed on the next run.

`m9_pointer`, unmodified: 5 of 5 on all 13 controls in both rooms.

`video_spot` was changed (approved): the camera now tilts down to the next footprint during the
walk. Every assertion is as it was.

### m5_check's dropped pinch

Earlier it failed twice in Colorful Home and once in Sunlit Room on "hidden again". It did not recur
in 10 runs (5 old code, 5 new). A real click goes through the same code, which ignores a pinch that
starts on a control or finds no surface, so it cannot be ruled out. Which happened is not known.

### Hangs and exits: cause not proven

| Time | Room | Scenario | What happened | Next run |
|---|---|---|---|---|
| 19:49:54 | Colorful Home | m9_pointer | never started | pass |
| 20:00:52 | Colorful Home | scan dump (temporary) | never started | pass |
| 20:13:37 | Sunlit Room | m10_standing | never started | pass |
| 20:23:49 | Colorful Home | m1_map | never started | pass |
| 01:11:31 | Colorful Home | m9_pointer | log stopped partway | pass |
| 01:25:05 | Colorful Home | m9_pointer | never started | pass |
| 01:53:55 | Sunlit Room | m2_levels | Lens Studio quit, no crash report; relaunched | pass |
| about 17:57 | Sunlit Room | m1_map (old code copy) | never started | pass |
| about 19:27 | Sunlit Room | c5_hide_again | Lens Studio quit, no crash report; relaunched | pass |

The Mac's display was off from 20:21 to 01:09 on the first night.

## Panel redesign, branch ui-judges (2026-12-29)

Changes: a shorter, darker panel; the four ages in one row under "Age in months" (19.3 cm wide,
buttons 4.1 x 3.6 cm); a line under each item answer with the item's height and the age's floor
reach, or "no floor close enough" when the height is within reach but there is nowhere to stand.
Surface detection and route rules are unchanged. No test was changed. Unit tests: **47 of 47**.

### "Moved away" tag: two faults, both fixed

- A click on the words did nothing: the pinch box was a flat slab on the surface, under them. It now
  reaches over the words.
- `m9_pointer` got no hover on the tag: the mouse still rested where "Move this away" had been, and
  the new tag's box was under it, so the mouse took the hover first. The button is now placed off the
  surface it removes, which also stops a second click in the same place from undoing the first.

### Final code, every scenario in both rooms

All passed, `m9_pointer` 5 of 5 on all 13 controls in both rooms, except these first runs. **Each is
flaky or unexplained; cause not proven.**

| Room | Scenario | Failure | After |
|---|---|---|---|
| Colorful Home | m2_levels | "level 2 after level 1" | passed on the next run |
| Colorful Home | m4_move | "the map to update" (2 s limit), **twice in a row** | passed 5 of 5; updates 0.56 to 1.04 s |
| Colorful Home | m5_check | one surface missing after Back to map | passed on the next run |
| Sunlit Room | m2_levels | "level 2 after level 1" | passed on the next run |

`m1_map` passed in both rooms in that run. One run each says nothing about its late surfaces, recorded
above; it also drew a surface after 4.71 s in Colorful Home earlier the same day, on this branch.

`m5_check` also failed once with "hidden again" on a wider version of the panel. In a later run the
pinch passed well below the panel, so the panel was not blocking it there.

Not tested: Evening Room, a real headset.

## Plain-wording round, branch ui-loop (2026-12-29)

Changes: the map label says "child reaches N cm"; "No route found" adds "This is not a safety
check"; the item height and "Age in months" lines are larger; settled map lines are fainter; the map
label draws above the arcs. Surface detection and route rules are unchanged. No test was changed.
Unit tests: **47 of 47**.

Every scenario passed in both rooms, `m9_pointer` 5 of 5 on all 13 controls. The map label draw order
was changed after the Sunlit Room run, and that run was not repeated.

**Hang:** `m9_pointer` in Colorful Home, started 23:02:44, hit the 600 s limit. It had been
interrupted from the terminal while running, so the two may be connected; **cause not proven**. The
next run passed, finishing by 23:30:54. `m5_check` passed on rerun but took longer than the 60 s the
tool call waits.

The number of surfaces on the Sunlit Room map differed between runs (3, 4 and 5) with detection
unchanged; cause not examined.

## Limit wording and focus highlight, branch ui-loop (2026-12-29 to 30)

Changes: the climb label reads "climbs N cm" / "(can manage N)" on its own two lines; on the map,
the climb being looked at is bright and the others fade, with nothing removed. **One expected string
in `tests/route.test.ts` changed to the new wording**, approved by me; no other test changed. Unit
tests: **47 of 47**. Surface detection and route rules are unchanged.

Every scenario passed in both rooms, `m9_pointer` 5 of 5 on all 13 controls, except these first runs:

| Room | Scenario | Failure | After |
|---|---|---|---|
| Colorful Home | m1_map | "a branch of the floor tree ends at the climb" (seen before, cause not found) | passed on the next run |
| Sunlit Room | m5_check | "the same surfaces": one more surface after Back to map | passed on the next run |

**The preview can run an old build** after a recompile or a room change. It was refreshed, and the new
wording checked on screen, before the runs counted here. A Sunlit Room run made before that refresh
was thrown out. The same may apply to the label draw-order change in the Colorful Home run of the
section above.

## Panel visual redesign, branch ui-panel (2026-12-30)

Changes, in `Panel.ts` only: the title is centred on the panel; "This is not a safety check" is one
line; the item height and the child's reach are two cards (amber for a height above that reach); the
action button is solid teal; the minimise button is 2.3 cm. Panel width and age buttons are as before.
No test was changed. Unit tests: **47 of 47**.

Every scenario passed in both rooms, `m9_pointer` 5 of 5 on all 13 controls, except these first runs:

| Room | Scenario | Failure | After |
|---|---|---|---|
| Colorful Home | m9_pointer | "12 mo" 4 of 5: the pointer was on the button, the click did not register in 1 s | 13 of 13 at 5 of 5 |
| Sunlit Room | m5_check | "the same surfaces": one more surface after Back to map | passed on the next run |

In a bright room the panel's background looks pale: the display adds light and cannot darken the room.
Not tested on a headset.

## Final run on main (2026-12-30)

After "Not reachable" went back to "No route found" (short gear answer too). Lens code otherwise
unchanged, and no test was changed. Unit tests: **47 of 47**.

All 37 scenarios ran in both rooms, the picture-setting ones included. `m9_pointer` scored 5 of 5 on all
13 controls in both. No run hung. All passed first time except:

| Room | Scenario | Failure | After |
|---|---|---|---|
| Colorful Home | m5_check | "the same surfaces": one surface fewer after Back to map | passed on the next run |
| Sunlit Room | m5_check | "the same surfaces": one surface more after Back to map | passed on the next run |
| Sunlit Room | map_shot_12 | "a map" timed out after 10 s: at 12 months nothing there is within a 30 cm step, and the old map appears to have been still clearing when the test looked (cause not proven) | passed on the next run |

`devpost/screenshots/` now holds pictures from this run only, 15 per room. The older folders named in
earlier sections are gone from it (they are still in git history).

## Card wording (2026-12-30)

The card "Nowhere to stand by it" now reads "Out of reach from floor". No test expects either text, and
none was changed. Unit tests: **47 of 47**. In both rooms these passed first time: `c0_basic_flow`,
`c2_climb`, `c2_early_pinch`, `c3_age`, `c4_move_restore`, `c4_out_of_view_arrow`, `c5_hide_again`,
`m5_check`, `m7_corner`, `m8_minimise` and `video_spot`. `m9_pointer` was not rerun. The five Colorful
Home pictures that show the card were retaken, and it fits.

## Quality pass: wording, readability and four bugs (2026-12-30)

Lens Studio 5.26.0 Preview, `Preview 1`, both rooms. Not run on a device.

### Unit tests

`node --test tests/route.test.ts` (Node 24.2.0): **47 of 47** before any change, **51 of 51** after.

Two existing expected strings were changed, because the wording they check was changed on request:
the step label is now "step up 42 cm / (model limit 45)", and the empty map reads "No climb found in
scanned area / Floor reach est. N cm". No other assertion was changed or removed.

Four tests were added, each for a bug below. The split-surface test and the two floor-tree tests fail
without their fix.

### Bugs fixed

| Bug | Cause | Test |
|---|---|---|
| The floor tree was not redrawn when an arc's start moved | The redraw key used `JSON.stringify` on Lens vectors, which gives `{}` | unit: redraw key |
| A removed surface that split in two came back | Only the piece that kept the old ID stayed removed | unit: split surface |
| A branch of the floor tree stopped short of its climb, or vanished | The 10 cm clearance also applied to the take-off after the scanned outline grew over that margin | unit: two floor-tree tests |
| A surface the scan lost briefly could go before 3 s were up | The 3 s ran from one regroup earlier than the one shown | `m1_map` "surfaces blinking" |

Also added: a pinch that hits no surface now says so; the panel says when a surface is removed. Both
are checked by the new scenario `m11_feedback`.

### LEAF, before changes (Colorful Home, unchanged code)

| Scenario | Result |
|---|---|
| m1_map | failed: "a branch of the floor tree ends at the climb"; on later runs also a late surface (3.17 s), one hang, then a pass |
| m2_levels | passed |
| m5_check | failed with my wrong camera pose (not a Lens fault); at the right pose failed "the same surfaces" |

### LEAF, final code

All 38 scenarios passed at least once in Colorful Home and at least once in Sunlit Room. `m9_pointer`
scored 5 of 5 on all 13 controls in both. That is not the same as every run passing:

| Room | `m1_map`, one fresh Lens start per run | Failure |
|---|---|---|
| Colorful Home | 7 of 8 passed | one surface at 43 cm drawn after 9.13 s |
| Sunlit Room | 5 of 5 passed, plus one run that hung | |

### Failures on the way, and still open

- **Late surfaces** in `m1_map` (2.3 to 9.1 s against a 2 s limit), several runs, both before and after
  the changes. Not root-caused. The test counts from when a surface is first seen, not from when it
  becomes climbable; which of the two is slow was not established.
- **Small patches come and go.** `m1_map` "came back" (a 4 to 5 square patch taking a new ID) and twice
  "a badge for every climb". Not fixed.
- **m5_check** "the same surfaces": one surface more or fewer after Back to map, as in earlier rounds.
- **Hangs and cancelled runs:** usually the first run after a recompile or a room change. Cause not
  proven. Each scenario passed on a later run.
- **My errors:** `m5_check` and `shot_within` were each run from the wrong camera pose and failed; both
  passed from the pose in test-spots.md.

### Contrast

White text against its background, measured on Preview screenshots from one pose, before and after:

| | Header | Sub-line | Age pills | Action button |
|---|---|---|---|---|
| Sunlit Room | 4.78 to 5.19 | 4.02 to 4.85 | 3.62 to 4.86 | 2.79 to 4.39 |
| Colorful Home | 14.11 to 17.83 | 8.92 to 14.79 | 7.42 to 17.22 | 4.39 to 10.49 |

A headset adds light to the real room, so these say nothing certain about glasses.

### Not covered

No headset. No systematic sweep of viewing distances; runs used the poses in test-spots.md and the
standing scenario. The "Scan incomplete" message has no picture. Sound was not heard.

`devpost/screenshots/` was retaken on this code, 15 per room.
