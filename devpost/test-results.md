# Test results (2026-12-26, Lens Studio 5.26.0 Preview, no device)

Spots and camera poses: test-spots.md. Unit tests (`node --test tests/route.test.ts`): 16 of 16.

## Final run: 20 LEAF runs, 20 passed, none repeated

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
- The tests read the Lens's state and object positions. Nothing was judged by eye: not the
  glows, footprints, outline, arrow or text. Sound was not heard.
- Pinches and the slider are driven by scripted SIK interactors, not a hand or mouse, so reach
  is not checked.
- The out-of-view case turns the camera by script.
- Nothing was run on a device.

## Scan cost

80 rays a frame, up from 40. Frame time under the same conditions: 44.7 ms at 40, 46.7 ms at 80,
48.4 ms at 120. Earlier that day 40 rays ran at 33 ms; the reason for that change is not known.
