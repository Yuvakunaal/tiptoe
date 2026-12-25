# Tiptoe progress (2026-12-26)

## State
The room-scan version is on branch `feat/room-scan`, not pushed. It replaces the hand-marked
furniture of v1 (tag `v1-marked-furniture`). `main` is unchanged by this work.

## Done
- World Query scan, level surfaces, route rules, footprints, age slider, move and restore,
  hide again, out-of-view arrow.
- Visual fixes (item, text, age control, footprints, end of walk), checked by screenshot in both
  rooms at 18, 24 and 36 (devpost/screenshots/room-scan/).
- LEAF: all criteria passed in both rooms afterwards (devpost/test-results.md).
- Unit tests 18/18.
- One approved change to the brief: criterion 2 (recorded in devpost/design-brief.md).

## Left for you
- Decide on the dining table answer in Colorful Home (devpost/test-results.md, "Open").
- Approve or reject the age control sliding up and down (devpost/design-brief.md).
- Try the journey by hand with the mouse in Interactive Preview.
- Look at it moving: the tests read scene state, and the screenshots are stills.
- Write the README "About" section.
- Push when ready, then record the video and make the repo public (brief, "After the build").

## Not verified
- Anything on real glasses: scanning a real room, pinching at distance, comfort, sound.
- A fresh clone of this branch.
- "Looking..." lasted 1.6 to 5.2 s after a pinch in the preview. On glasses, with the head
  moving, it may last longer: it ends only once the scan near the spot holds still.

## Working with LEAF through MCP
- The first run right after a recompile can hang; refresh the preview first.
- Runs over about 60 s time out in the tool call but keep going; read PASSED/FAILED from the Lens
  Studio log.
- Run one at a time.
- After switching rooms, wait for the preview to reset before running.
- If no preview starts the Lens at all, restart Lens Studio (seen once on 2026-12-26).

## Test notes
- Set the preview camera pose from devpost/test-spots.md before a run.
