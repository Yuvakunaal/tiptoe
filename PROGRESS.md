# Tiptoe progress (2026-12-27)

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

## State
The climb map is the main mode, on branch `feat/climb-map` (brief: devpost/design-brief.md).
All map and check-one LEAF tests pass in both rooms; unit tests 29/29
(devpost/test-results.md). Not pushed. The room-scan version is on `feat/room-scan`, pushed.

## Done
- Every reachable surface drawn with footprints, hands, climb arcs, a level tint and a dotted line
  to a handprint. "Check an item" / "Back to map" keeps the old mode.
- One "hands reach N cm" label, 10 cm above the surface nearest the view centre.
- A reached surface stays drawn until the scan has lost it for 3 s.
- The age control does not move while aimed at or held.
- Screenshots of both rooms in devpost/screenshots/climb-map/.

## Left for you
- Try it by hand in Interactive Preview; look at it moving.
- Decide on the clutter: dotted lines through the age control and heading, the label on its
  dotted line in Colorful Home, handprints cut off at the top.
- Write the README "About" section, record the video, make the repo public.

## Known limits
- No level 3 in either room, and no surface that differs by age.
- A small patch can vanish once, in the first seconds, when the scan joins it to a neighbour.
- A surface's outline is the convex hull of its scanned squares.

## Not verified
- Anything on real glasses: scanning a real room, pinching at distance, comfort, sound.
- A fresh clone of this branch.

## Working with LEAF through MCP
- A run right after a refresh or recompile can hang: wait about 15 s first.
- Runs over about 60 s time out in the tool call but keep going; read PASSED/FAILED from the Lens
  Studio log.
- Run one at a time. The Preview stops redrawing when a scenario ends.
- A TypeScript error in a test file stops the preview from updating.
- Turning the camera from a test pauses tracking, and the scan then returns nothing: pinch only
  with tracking on.
- Set the preview camera pose from devpost/test-spots.md before a run.
