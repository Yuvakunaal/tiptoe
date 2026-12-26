# Tiptoe progress (2026-12-26)

## State
Building the climb map as the main mode on branch `feat/climb-map` (brief:
devpost/design-brief.md). Work in progress: `m1_map` and the age control still fail. Not pushed.
The finished room-scan version is on `feat/room-scan`, pushed to origin.

## Done on the climb map
- Basic map: every reachable surface is drawn with footprints, hands, climb arcs, a level tint and
  a dotted line to a handprint. "Check an item" / "Back to map" keeps the old mode.
- One "hands reach N cm" label, 10 cm above the reached surface nearest the view centre
  (not yet checked by screenshot).
- The label and handprint follow a surface's height when the scan refines it.
- Brief updated with the approved age-criterion and label changes.
- Unit tests 29/29.

## Left to do
1. **`m1_map` (Sunlit Room), failed twice.**
   - First: 5 drawings for 4 reached surfaces. Likely a removed drawing still fading; the test now
     waits for it to go.
   - Then: `Cannot read property 'h' of undefined`. Likely `describe()` in MapDriver.ts looked up a
     surface the scan had dropped, while MapView still kept its drawing (KEEP_MISSING 0.75 s).
     Not proven.
   - Proposed, not yet approved: wait until every drawing's surface is still seen, keeping all
     checks. If surfaces keep flickering, that is a Lens problem.
2. **Age control moves while held.** With a simulated hand pinching it, turning the head moved it
   about 43 cm. It must not move while aimed at or dragged: hold `followMapPanel` and
   `keepMapPanelClear` (and check-mode placement) while it is hovered or dragged.
   - Drags on a still control work (24 to 36, 36 to 24). A drag during a glide was not cleanly
     tested.
   - The test drag (TiptoeDriver.ts) now waits for the control to stop moving, which could hide
     this fault. The fix needs its own check that the control stays put while held.
3. Write devpost/test-results.md: neither room has a level 3; no surface in either room differs by
   age (the 48 cm unit test covers it); the old glow scan test was replaced by `m1_map`.
4. Run all map tests (m1_map, m2_levels, m3_age, m4_move, m5_check) and all check-one tests in
   both rooms.
   - Sunlit: m2_levels passes; m3_age passed before the label change; m4_move and m5_check failed
     once each, test setup since changed, not re-run.
   - Colorful Home: m1_map and check-one tests passed before the later changes; m2 to m5 not run.
5. Screenshot both rooms, check every image for clutter, zip into devpost/screenshots.zip (don't
   commit) and give the full path.
6. Commit. Don't push.

## Working with LEAF through MCP
- The first run right after a recompile can hang; refresh the preview and wait about 12 s.
- Runs over about 60 s time out in the tool call but keep going; read PASSED/FAILED from the Lens
  Studio log.
- Run one at a time.
- The Preview stops redrawing when a scenario ends. A screenshot can show an older frame: check
  the run time on the banner.
- After switching rooms, wait for the preview to reset before running.
- A TypeScript error in a test file stops the preview from updating.
- Set the preview camera pose from devpost/test-spots.md before a run (map tests: Colorful
  (-50,-80,-300), Sunlit (0,-80,-300)).
