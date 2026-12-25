# Test results (2026-12-26, Lens Studio 5.26.0 Preview, no device)

Spots and camera poses: test-spots.md. Unit tests (`node --test tests/route.test.ts`): 18 of 18.

## After the visual fixes (latest code)

| LEAF scenario | Colorful Home | Sunlit Room |
|---|---|---|
| c0_basic_flow | pass | pass |
| c1_scan (3 runs) | pass, pass, pass | pass, pass, pass |
| c2_climb, c2_early_pinch | pass, pass | pass, pass |
| c3_age | pass | pass |
| c4_move_restore, c4_out_of_view_arrow | pass, pass | pass, pass |
| c5_hide_again | pass | pass |
| shot_18, shot_24, shot_36 (screenshots only) | pass | pass |

One further run of shot_36 timed out as the first run after a recompile, and passed when repeated.
Screenshots: screenshots/room-scan/.

Fails on the way, on earlier code of the same day: shot_24 timed out twice as the first runs
after adding it, then passed; shot_24 in Colorful Home failed once because a floor answer had no
walk (fixed, with a unit test).

**Open: the dining table answer is not steady.** The item 73 cm up in Colorful Home usually
answers "Within reach from the floor", but has answered a climb after more of the table top was
scanned. Gaps in the scanned table top let floor under it count as a standing spot, so the walk
ends under the table. Not fixed: it is a route rule, outside a visual fix.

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
