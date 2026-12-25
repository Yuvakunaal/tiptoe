# Tiptoe progress (2026-12-25)

## State
Implementation matches devpost/design-brief.md as far as Preview can show. main is pushed to the private GitHub repo (Yuvakunaal/tiptoe).

## Done
- Edge cases: 5 LEAF scenarios plus a manual Preview reset mid-walk. No Lens bug found.
- LEAF: 15/15 passed on the final build (devpost/test-results.md).
- Route rules in Assets/Scripts/RouteLogic.ts; Node tests 10/10 (`node --test tests/route.test.ts`).
- README.md written. Audit: no keys, tokens, MCP configs or files over 50 MB tracked.
- Fresh clone opened in Lens Studio (checked by me): the box, outlines and route showed.

## Left for you
- Write the README "About" section.
- Try the journey by hand with the mouse in Interactive Preview.
- Record the video (under 2 minutes) and make the repo public (brief, "After the build").

## Not verified
- Anything on real glasses: pinching from 3.3 m, reading the route, comfort, sound.
- Edge cases were checked from scene state, not by eye.
- A fresh clone (Git LFS) opening on another machine (the clone I checked was on this Mac).

## Working with LEAF through MCP
- The first run right after a recompile can hang; refresh the preview first.
- Runs over about 60 s time out in the tool call but keep going; read PASSED/FAILED from the Lens Studio log.
- Run one at a time: a new run resets the one in progress.

## Test notes
- The age tab appears only after the slider has been released once.
