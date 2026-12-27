# Test results (2026-12-27, Lens Studio 5.26.0 Preview, no device)

## Known issue: m1_map blinks in Sunlit Room (2026-12-28)

`m1_map` sometimes fails with "surfaces blinking": the scan loses a small patch for 3 s and its
drawing is taken off the map. At the documented camera pose it passed **4 of 5** runs on the
fixed-panel code (`a950cb6`) and **5 of 5** on `freeze-v1`. Cause not found. The test is unchanged.

## Freeze run, freeze-v1 (2026-12-27)

Every scenario run once in each room on the frozen Lens code, with no fixes and no re-runs of a
result. Unit tests: **34 of 34 pass**. LEAF: **Colorful Home 27 of 28, Sunlit Room 28 of 28**.
`shot_*`, `video_18`, `video_24`, `map_shot_*` and `survey` set up pictures or print surfaces; a
pass means they ran to the end.

| Scenario | Colorful Home | Sunlit Room |
|---|---|---|
| m1_map | pass | pass |
| m2_levels | pass | pass |
| m3_age | pass | pass |
| m4_move | pass | pass |
| m5_check | **FAIL** | pass |
| m6_hold | pass | pass |
| c0_basic_flow | pass | pass |
| c2_climb | pass | pass |
| c2_early_pinch | pass | pass |
| c3_age | pass | pass |
| c4_move_restore | pass | pass |
| c4_out_of_view_arrow | pass | pass |
| c5_hide_again | pass | pass |
| video_spot | pass | pass |
| video_18 | pass | pass |
| video_24 | pass | pass |
| shot_18 | pass | pass |
| shot_24 | pass | pass |
| shot_36 | pass | pass |
| shot_move_button | pass | pass |
| shot_moved_away | pass | pass |
| map_shot_18 | pass | pass |
| map_shot_24 | pass | pass |
| map_shot_36 | pass | pass |
| map_shot_labels | pass | pass |
| map_shot_check | pass | pass |
| map_shot_moved | pass | pass |
| survey | pass | pass |

### The fail
- **m5_check, Colorful Home:** "the same surfaces" after returning from Check an item. Expected
  11,12,16,21,24,6 and got 11,12,16,24,6. A 68 cm patch of the dining table (#21) was joined to
  the 71 cm tabletop (#6) by the scan while the check ran. Not fixed.

### Flaky from earlier runs, passed this time
- `m2_levels` has failed when a surface was first scanned after an age change, and so lit out of
  level order.
- `m5_check` has also failed in Sunlit Room on the patch on top of the speaker.

### Runs that did not count
- **A batch of all 28 ran with the wrong room loaded.** The preview was on Colorful Home while the
  camera poses were Sunlit Room's (I had not checked the room first). It counts for neither room.
  21 passed. 7 failed: `m5_check` ("hidden again" timed out), and `c3_age`, `shot_18`, `shot_24`,
  `shot_36`, `shot_move_button`, `shot_moved_away` ("item hidden" timed out: the pinch at a Sunlit
  Room spot hid nothing).
- The first `c0_basic_flow` start after switching to Sunlit Room hung and never ran. The preview
  stayed unresponsive for about 8 minutes (two refreshes and one screenshot timed out), then
  recovered without a restart.

Camera poses: test-spots.md (`m5_check` in Sunlit Room used (0, -80, -300)).

## Climb map simplify (2026-12-27)

34 unit tests pass.

| Scenario | Colorful Home | Sunlit Room |
|---|---|---|
| m1_map, m3_age, m4_move, m5_check, m6_hold | pass | pass |
| m2_levels | pass | **flaky: passed once, failed once** |
| c0, c2 (both), c3, c4 (both), c5, video_spot (Check an item) | pass | pass |

- m2_levels in Sunlit: a 39 cm patch was first scanned 2 s after the age change, so it lit 1.4 s after level 2. The test expects every level 1 surface before level 2. Not fixed; test unchanged.
- After the last arc change (arcs move when a surface height settles), only Sunlit m1 to m6 were re-run. Colorful Home tests and the Sunlit Check an item tests ran before it (Check an item does not use that code).
- Sunlit screenshots show 4 surfaces at 18 months and 3 at 36: they are separate launches, and the small speaker-top patch was not scanned in the second. On one scan, both ages reach the same surfaces (unit test added).
- m5_check failed once in Sunlit on the same speaker patch, then passed unchanged.
- Seen in screenshots: floor footprints behind furniture look to be on it (the display hides nothing behind real objects).
- colorful-18 and colorful-step-moved were taken before the label was set to draw over arcs.

Spots and camera poses: test-spots.md. Unit tests (`node --test tests/route.test.ts`): 29 of 29.

## Climb map (branch feat/climb-map)

The Lens code was the same for every pass below. Some test helpers gained extra waiting between runs.

| LEAF scenario | Done criterion | Colorful Home | Sunlit Room |
|---|---|---|---|
| m1_map | 1, map | pass | pass |
| m2_levels | 2, levels and labels | pass | pass |
| m3_age | 3, age | pass | pass |
| m4_move | 4, move and restore | pass | pass |
| m5_check | 5, check one item | pass | pass |
| m6_hold | age control holds still | pass | pass |
| c0_basic_flow | check-item journey | pass | pass |
| c2_climb, c2_early_pinch | check item | pass, pass | pass, pass |
| c3_age | check item | pass | pass |
| c4_move_restore, c4_out_of_view_arrow | check item | pass, pass | pass, pass |
| c5_hide_again | check item | pass | pass |
| video_spot | video spot | pass | pass |

### What the rooms cannot show
- **No level 3 or higher** in either room. Levels 1 and 2 are tested; the level 3 tint is not seen.
- **No surface differs by age** in either room: only the step limit changes the map (45 cm against
  50 cm) and no stable surface falls between. The unit test with a 48 cm step covers it.
- The old scan test (surfaces glow) was removed with the glow; `m1_map` replaces it.

### Behaviour worth knowing
- In the first 10 s or so the scan joins small patches to their neighbours. A drawing can go once,
  after 3 s missing. In the runs logged, none came back.
- Surface counts differ a little from one launch to the next.
- The scan answers only for what is in view: a pinch or click on a spot out of view does nothing.
  A normal mouse click on the Colorful Home lamp, looking at it, hid the item there.
- Footprints walk on only while you look where the next one goes.

### Test changes made while fixing
- `m1_map` also watches for 10 s: a drawing may go only after 3 s missing, and none may come back.
- `m4_move` and `m5_check` take their first list of surfaces once the map has held still (5 s and
  12 s), because small patches are still being joined before then.
- `m5_check` runs in Colorful Home from (-50, -38, -300) so the lamp is in view, and tilts down
  while the footprints walk.

### Screenshots (screenshots/climb-map/), judged by eye
Each room at 18 and 36 months, after "Check an item", and with a step moved away. Not fixed:
- Dotted lines and handprints run through the age control and the heading.
- In Colorful Home the "hands reach" label sits on its own dotted line.
- Some handprints are cut off at the top of the view.

Each shot is a separate scan, so counts in two shots are not an age comparison.

### Not checked
- Anything on real glasses. Sound.
- The simulated-hand check of the control was not repeated after the fix; `m6_hold` covers it.

# Earlier: room-scan version (2026-12-26, branch feat/room-scan)

Spots and camera poses: test-spots.md. Unit tests (`node --test tests/route.test.ts`): 20 of 20.

## Latest code: dotted line to the item, rounded arcs, "Move this away"

Every criterion passed in both rooms on this code.

| LEAF scenario | Colorful Home | Sunlit Room |
|---|---|---|
| c0_basic_flow | pass | pass |
| c1_scan (3 runs) | pass, pass, pass | pass, pass, pass |
| c2_climb, c2_early_pinch | pass, pass | pass, pass |
| c3_age | pass | pass |
| c4_move_restore, c4_out_of_view_arrow | pass, pass | pass, pass |
| c5_hide_again | pass | pass |
| video_spot | pass (one fail, run from the wrong camera pose) | pass |

Unit tests: 20 of 20. c2_climb now also checks that each arc rises no more than 15 cm over the
higher footprint, and that the dotted line runs from the last footprint to the item.

Screenshots (screenshots/room-scan/), judged by eye. Limits:

- On a table top the walk ends directly under the item, so the dotted line is only a few cm long
  and the handprint covers it. The last arc is what shows the connection.
- Colorful Home video spot: the item is too high for the age control to fit above it, so the
  dotted line is faint behind the control and breaks at the text.

## Before these fixes: climb arcs, reach-through rule, video spots

| LEAF scenario | Colorful Home | Sunlit Room |
|---|---|---|
| c0_basic_flow | pass | pass |
| c1_scan (3 runs) | pass, pass, pass | pass, pass, pass |
| c2_climb, c2_early_pinch | pass, pass | pass, pass |
| c3_age | pass | pass |
| c4_move_restore, c4_out_of_view_arrow | pass, pass | pass, pass |
| c5_hide_again | pass | pass |
| video_spot | pass | pass |
| shot_18, shot_24, shot_36 (screenshots only) | pass | pass |

The same criteria also all passed once in both rooms on code from earlier in this round, before
the last two layout fixes (text cut off at the right edge; a hand drawn over the text).

Every fail in this round:
- c2_climb, Colorful Home, first run after a recompile and room load: failed, nothing shown until
  5.05 s after release (limit 1 s). Passed on repeat and on every later run. Worth watching.
- video_spot, while it was being written: failed once because the camera did not include the
  spot, and once because the walk waits for the view to reach the footprints.

### Seconds

| Room, run | "Looking..." after pinch | Scan settled after pinch | First print after settled |
|---|---|---|---|
| Colorful c0 / c2 / early | 0.13 / 0.15 / 0.08 | 2.72 / 1.40 / 3.37 | 0.64 / 0.61 / 0.61 |
| Sunlit c0 / c2 / early | 0.15 / 0.12 / 0.15 | 4.34 / 1.10 / 6.00 | 0.61 / 0.63 / 0.65 |

Criterion 1 (limit 2), Colorful floor / 37 / 73 cm: 0.28/0.81/0.54, 0.94/1.22/0.94,
0.95/0.95/0.95. Sunlit floor / 34 / 37 cm: 0.25/0.25/0.51, 1.06/1.06/1.06, 0.93/0.93/1.49.

### Screenshots from that run, judged by eye

Arcs, dots, both hands, the text line, and no overlap between text, control and item. When the
Sunlit Room camera is aimed low there is no room above the item, so the control goes under the
climb, well below the item (sunlit-24-looking-lower.png).

### Tests that changed
- ClimbScenario now expects the climb line, one arc and two hands per level (it expected no text).
- The unit test "a floor answer always has a walk" now places its random items near a table edge:
  under the new rule an item in the middle of a table has no floor answer.
- The slider drag in the tests scales with the control's size.

## Run before the visual fixes: 20 LEAF runs, 20 passed

| LEAF scenario | Done criterion | Colorful Home | Sunlit Room |
|---|---|---|---|
| c0_basic_flow | journey | pass | pass |
| c1_scan (3 runs) | 1 | pass, pass, pass | pass, pass, pass |
| c2_climb | 2 | pass | pass |
| c2_early_pinch | 2 | pass | pass |
| c3_age | 3 | pass | pass |
| c4_move_restore | 4 | pass | pass |
| c4_out_of_view_arrow | 4 | pass | pass |
| c5_hide_again | 5 | pass | pass |

### Criterion 1: seconds from Lens start until each surface glowed (limit 2)

| Run | Colorful: floor / 37 cm / 73 cm | Sunlit: floor / 34 cm / 37 cm |
|---|---|---|
| 1 | 0.27 / 0.53 / 0.53 | 0.27 / 0.27 / 0.27 |
| 2 | 1.04 / 1.32 / 1.04 | 1.14 / 1.14 / 1.44 |
| 3 | 1.05 / 1.38 / 1.65 | 1.10 / 1.10 / 1.10 |

### Criterion 2: seconds

| Run | "Looking..." after pinch | Scan settled after pinch | First print after settled |
|---|---|---|---|
| Colorful c0 / c2 / early | 0.13 / 0.14 / 0.08 | 2.66 / 1.86 / 3.16 | 0.60 / 0.62 / 0.64 |
| Sunlit c0 / c2 / early | 0.13 / 0.08 / 0.07 | 1.61 / 1.57 / 5.19 | 0.62 / 0.63 / 0.61 |

"Scan settled" is the moment the Lens gives its answer, checked every 0.25 s.

### Criterion 4: seconds after the pinch

| Room | Route updated | Route back after restore |
|---|---|---|
| Colorful Home | 0.58 (another climb) | 0.53 |
| Sunlit Room | under 0.01 (no route) | 0.60 |

## Earlier runs the same day, at commit bdd6522

| LEAF scenario | Colorful Home | Sunlit Room |
|---|---|---|
| c0_basic_flow | pass | pass |
| c1_scan | 2 pass, 1 fail (floor 2.12 s) | 3 pass |
| c2_climb | old spot: failed every run at 40 rays, passed once at 80. New spot: 1 fail, 1 pass | pass |
| c3_age | pass | pass |
| c4_move_restore | fail ("Object is null" at restore) | fail (same) |
| c4_out_of_view_arrow | fail (early "floor" answer) | fail (no route left to point at) |
| c5_hide_again | fail (early "floor" answer) | pass |

Also: two Sunlit scan runs just after a room switch reported the coffee table as the floor, and
one Sunlit climb run used the wrong room's spot for the same reason. Lens Studio's preview then
stopped starting the Lens until it was restarted; no runs were counted from that period.

## Limits of these tests

- "As I look around" is tested from fixed camera poses; times count from Lens start.
- The tests read the Lens's state and object positions. The screenshots were judged by eye for the
  item, footprints, text, control and arrow; the glows and outline were not. Sound was not heard.
- Pinches and the slider are driven by scripted SIK interactors, not a hand or mouse, so reach
  is not checked.
- The out-of-view case turns the camera by script.
- Nothing was run on a device.

## Scan cost

80 rays a frame, up from 40. Frame time under the same conditions: 44.7 ms at 40, 46.7 ms at 80,
48.4 ms at 120. Earlier that day 40 rays ran at 33 ms; the reason for that change is not known.
