# Tiptoe progress (2026-12-26)

## State
The room-scan version is on branch `feat/room-scan`, pushed to origin. It replaces the hand-marked
furniture of v1 (tag `v1-marked-furniture`). `main` is unchanged by this work.

## Done
- World Query scan, level surfaces, route rules, footprints, age slider, move and restore,
  hide again, out-of-view arrow.
- Visual fixes (item, text, age control, footprints, end of walk).
- A child can't reach through the surface holding the item (approved change, unit tested).
- Climb arcs with moving dots, both hands on each edge, "Reachable by climbing: N step(s)."
- Age control stays by the item and moves up or down only (approved).
- A video spot in each room (devpost/test-spots.md).
- A dotted line from the last footprint to the item, thicker rounded arcs, and a "Move this
  away" button placed clear of the text, age control and route.
- LEAF: all criteria passed in both rooms on the latest code (devpost/test-results.md).
- Unit tests 20/20. Screenshots of both rooms at 18, 24 and
  36, the video spots and "Move this away" (devpost/screenshots/room-scan/).

## Left for you
- Try the journey by hand with the mouse in Interactive Preview.
- Look at it moving: the tests read scene state, and the screenshots are stills.
- Write the README "About" section.
- Record the video and make the repo public (brief, "After the build").

## Known limits
- A surface's outline is the convex hull of its scanned squares, so an L-shaped surface also
  covers the floor inside its bend.
- With the view aimed low at a high item, the age control sits under the climb, not by the item.
- Colorful Home video spot: the dotted line passes behind the age control and its text.
- One criterion 2 run took 5.05 s (limit 1 s), the first run after a recompile.

## Not verified
- Anything on real glasses: scanning a real room, pinching at distance, comfort, sound.
- A fresh clone of this branch.
- "Looking..." lasted 1.1 to 6.0 s after a pinch in the preview. On glasses, with the head
  moving, it may last longer: it ends only once the scan near the spot holds still.

## Working with LEAF through MCP
- The first run right after a recompile can hang; refresh the preview first.
- Runs over about 60 s time out in the tool call but keep going; read PASSED/FAILED from the Lens
  Studio log.
- Run one at a time.
- The Preview stops redrawing when a scenario ends. A screenshot can show an older frame: check
  the run time on the banner.
- After switching rooms, wait for the preview to reset before running.
- If no preview starts the Lens at all, restart Lens Studio (seen once on 2026-12-26).

## Test notes
- Set the preview camera pose from devpost/test-spots.md before a run.
