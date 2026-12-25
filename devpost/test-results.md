# Test results (2026-12-26, Lens Studio preview, no device)

Code tested: commit bdd6522. Spots and camera poses: test-spots.md.
Unit tests (`node --test tests/route.test.ts`): 14 of 14 pass.

| LEAF scenario | Colorful Home | Sunlit Room |
|---|---|---|
| c0_basic_flow (hide, change age, walk) | pass | pass |
| c1_scan | 2 pass, 1 fail | 3 pass |
| c2_climb | new spot: 1 fail, 1 pass | pass |
| c3_age | pass | pass |
| c4_move_restore | fail (restore) | fail (restore) |
| c4_out_of_view_arrow | fail | fail |
| c5_hide_again | fail | pass |

## Criterion 1: seconds from Lens start until each surface glowed (limit 2)

| Run | Colorful: floor / 37 cm / 73 cm | Sunlit: floor / 34 cm / 37 cm |
|---|---|---|
| 1 | 0.79 / 0.25 / 0.52 | 0.92 / 0.92 / 1.45 |
| 2 | **2.12** / 0.51 / 0.51 | 0.93 / 0.93 / 0.93 |
| 3 | 1.18 / 0.90 / 0.90 | 0.89 / 0.89 / 1.15 |

Two more Sunlit runs, just after switching rooms, are not in the table: the Lens reported the
floor at -144.5 (real floor about -178, coffee table 34 cm above it), so the test used the
wrong room's spots. Probably the coffee table was taken for the floor. Cause not confirmed.

## Old Colorful Home climb spot

Failed on every run with the 40-ray scan. Passed on its one re-run with the 80-ray scan.

## Failures

- **Early scan (Colorful Home: c2, c4 arrow, c5).** A spot hidden about 2 s after "Pinch a
  spot" can read "Within reach from the floor" because the table top is still filling in. The
  same spot read "climb" about 10 s later.
- **Restore (both rooms).** After a dimmed surface is pinched the route returns, then the run
  ends with "Object is null". Suspected: the pinched outline is destroyed during its own
  pinch. Delaying the restore by one frame did not fix it (change not kept).
- **Arrow (Sunlit Room).** Moving the step leaves no route, so there is nothing to point at.
  The arrow is not tested in this room.

## Limits of these tests

- "As I look around" is tested from fixed camera poses; times count from Lens start.
- The out-of-view case turns the camera by script.
- Nothing was run on a device.

## Scan cost

Ray count was raised from 40 to 80 a frame. Frame time under the same conditions: 44.7 ms at
40, 46.7 ms at 80, 48.4 ms at 120. Earlier in the session 40 rays ran at 33 ms; the reason
for that change is not known.
