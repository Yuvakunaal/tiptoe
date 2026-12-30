---
status: approved
---

# Design brief: Tiptoe

For parents of toddlers aged 12 to 36 months. You put something up high, but your child grows and learns to climb. "Your safe spot expires." Tiptoe shows where a toddler could climb to in the room.

## The one spatial moment
As I look around, footprints climb out from the floor, one level at a time, to every surface a child of this age can get onto.

The full journey:
1. I look around. No pinch needed. The map starts at 18 months (default).
2. Footprints and arcs spread to every climbable surface: all 1-climb surfaces, then 2, then 3+.
3. Each reached surface is tinted by level, with its reachable area marked: a thin dotted line up to a small handprint. The surface I look at also shows "child reaches N cm".
4. Four age buttons, 12 / 18 / 24 / 36 months, are on the panel and redraw the map.
5. I pinch a step and choose "Move this away": that surface and everything that depended on it update within 2 s.
6. Second action: I pinch "Check an item", pinch a spot, and check one item as built now (route, dotted reach, handprint). The same button, now "Back to map", returns me.

## Why it belongs on glasses
- Uses: shares your view; draws in the world; leaves your body free.
- Why it's better than the phone or laptop version: the route is drawn at real size on the surfaces around you, found as you look.

## Product or overlay
- Type: overlay on the room.
- What the real version would sense: level surfaces and their heights. It never recognises what an object is.
- Stand-in for the preview: the room is a Lens Studio Preview room. Surfaces are found with World Query. Moving furniture is a pinch.

## Route rules
These are my assumptions, not research facts. The climb map uses them unchanged. A surface at the same or a lower height reached by another climb counts as a further level (default).

| Age | Max step up | Reach |
|---|---|---|
| 12 months | 30 cm | 87 cm |
| 18 months | 45 cm | 95 cm |
| 24 months | 50 cm | 101 cm |
| 36 months | 50 cm | 112 cm |

- Max gap between surfaces: 30 cm.
- Surfaces are separated by height AND connection. Same height means within 3 cm (default).
- Patches under 20 x 20 cm are ignored.
- Walls can hold an item but are never climbing steps.
- The floor is the lowest large surface found (default).
- Reach is measured up from where the child stands, and no more than 30 cm sideways, including from the floor (default).
- **A child can't reach through a surface.** "Within reach from the floor" only counts from floor
  outside the outline of the surface holding the item. Gaps inside the outline count as surface.
- **A child never stands under or inside a raised surface** (approved 2026-12-28). No footprint,
  standing point or arc start may lie within any scanned surface's outline (seen from above), with a
  10 cm margin. Reach (30 cm sideways) is measured from the last valid standing point, and the dotted
  reach line must not pass through furniture. Applies to the map and to Check an item.
  - The 10 cm margin applies when a route is planned. If the scan grows afterwards, nothing drawn may
    be inside a surface outline, but it may be closer than 10 cm (approved 2026-12-29).
  - A climb already drawn on the map is never removed because the scan grew over its start: with no
    new valid start, the old one stays (approved 2026-12-29).
  - "Under" means lower than it by more than 3 cm, so a child can stand on a surface and on others at
    the same height (default).
- **Behind furniture that holds the item, a child only stands on floor the scan saw** (my assumption,
  approved 2026-12-28): there is usually a wall there, which the scan does not report.
- Fewest hops wins, then shortest (default). The current route is kept while it still works (default).
- **Within reach from the floor:** footprints walk straight to the item on the floor, a handprint appears on it, and the text reads "Within reach from the floor." No climb is shown. Changing the age rechecks it.
- **No route:** the panel reads "No route found. This is not a safety check". No partial climb is shown (default).

## Where things live
- Where the user is looking during the main task: around their own height and below, at the hiding spot and the surfaces leading to it, from wherever they stand.
- Climb map: footprints and arcs from the floor to every reached surface, each surface tinted by level (1, 2, 3+ climbs), its reachable area marked.
- Reachable area: the top of each reached surface is tinted, with one thin dotted line going up from it to a small handprint. The label "child reaches N cm" (surface height + reach at that age) stands about 10 cm above the surface. Only one label shows at a time, for the reached surface nearest the centre of my view, and it stays while I look there. The line and handprint stay, dimmed once their level has settled. No rings, walls or volumes.
- Surfaces that aren't reached: nothing drawn.
- Focal point: only the newest level animates; earlier levels settle and dim (default). No clutter.
- Item: a small glowing marker at the pinched spot, with a pinch area about 15 cm across (default).
- Footprints: glowing light-teal child footprints, 14 cm long, on the floor and on the steps.
- Handprint: small, on the item.
- Panel: fixed in the top-left corner of my view. It holds the answer, four age buttons (12, 18, 24, 36 months) and "Check an item" / "Back to map". A minus shrinks it to a gear with the short answer under it.
- "Move this away": one button just above the pinched step, facing me (default).
- Moved-away surface: faint outline with "Moved away" (default).
- Text: short, light colour, on the panel or on the step it's about (default).

## Hands and input
- Check one item (second action): pinch "Check an item", then pinch a spot on any surface. The check works as built now.
- Back to the map: pinch the same button, which reads "Back to map".
- Change the age: pinch an age button.
- Move furniture away: pinch a step on the map or in the current route, then pinch "Move this away".
- Restore: pinch the moved-away surface.
- Hide somewhere else: pinch the hidden item. It lifts and the text reads "Pinch a new spot." The next pinch on any surface hides it there. Until then, pinching the item again puts it back.
- Any other surface does nothing when pinched. The surface holding the item can't be moved away.
- Hiding on a moved-away surface restores that surface (default). Other moved-away surfaces stay moved away (default).
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none.

## When things show
- On opening: "Look around, including the floor" (default).
- Map: it builds as I look, with no pinch. Newly scanned surfaces join it without redrawing what is already there (default).
- Nothing glows or is drawn on a surface that isn't reached. The one exception: a surface I moved away keeps its faint outline, so I can pinch it back (default).
- Map text: "N surfaces, Reachable by climbing", or "Nothing to climb. Hands still reach N cm from the floor".
- Changing the age redraws the map.
- "Check an item": the map hides and the text reads "Pinch a spot". "Back to map" brings the map back.
- In the one-item check: the footprints walk in one print every 0.4 s with a soft tap; they start on the floor inside my view; if the route is out of view, a small arrow points to it and the footprints wait; if no floor is in view, the arrow points down (default).
- Colours: light only.
- Never say "safe".

## Done criteria
Each must pass in BOTH Sunlit Room and Colorful Home. Test spots and surfaces are picked in each room and written down (default).
1. **Map:** as I look around with no pinch, every surface the rules allow gets footprints, a tint, and a dotted line with a handprint within 2 s of its scan settling. Nothing is drawn on any other surface.
2. **Levels:** levels appear in order, 1, then 2, then 3+, each with its matching tint. One "child reaches N cm" label shows, about 10 cm above the reached surface nearest the centre of my view.
3. **Age:** changing the age updates every 'child reaches' height within 2 s, and the map follows the step rule.
4. **Move and restore:** I pinch a step and "Move this away": within 2 s that surface and everything that depended on it are gone or re-routed. Pinching the dimmed surface brings them back within 2 s.
5. **Check one item:** from the map I pinch "Check an item", then a spot, and get the route as built now (first print or "Looking..." within 1 s, a handprint on the item), with its age answer and hide-again, then "Back to map" returns me to it.

## Changes approved after the brief

- **2026-12-26, criterion 2 (approved by me).** Was: "The first print appears within 1 s."
  Now: "Within 1 s of the pinch, either the first print appears or 'Looking...' shows. Once
  the scan has settled, the first print appears within 1 s." Why: a spot pinched while the
  surfaces around it were still filling in could be answered wrongly, so the Lens shows
  "Looking..." and gives no answer until the scan near the spot and the floor have held still
  for about 1 s.
- **2026-12-26, visuals (asked for by me).** Item at least 15 cm wide with its ring, always
  visible or pointed at. Text about twice as big, on one line above the age control, never
  overlapping the control or the item. Three clear age stops, no other circles. Footprints are
  bare feet about 14 cm long (was 12 cm), left and right alternating. The walk ends at the floor
  spot nearest the item.
- **2026-12-26, reach through a surface (approved by me).** A child can't reach through a
  surface: "Within reach from the floor" only counts from floor outside the outline of the
  surface holding the item, and gaps inside the outline count as surface. Why: in Colorful Home
  the walk ended under the dining table, through a gap in its scanned top.
- **2026-12-26, climbs (asked for by me).** Every climb shows a bright arc with moving dots from
  one level to the next, and both handprints on the edge being climbed. A climb answer also gets
  the line "Reachable by climbing: N step(s)."
- **2026-12-26, age control (approved by me).** It stays in one place near the item. It moves up
  or down only, to keep clear of the item, footprints, hands and arcs. The text sits above it.

- **2026-12-26, climb map (asked for by me).** The main mode is now a map of every surface a child
  of the chosen age can climb to, found with no pinch. Checking one item is the second action.
  Surfaces no longer glow when found.
- **2026-12-26, map age criterion (approved by me).** "A written-down surface is on the map at one
  age and not at another" is replaced with "changing the age updates every 'hands reach' height
  within 2 s, and the map follows the step rule". No surface in either room showed the difference:
  only the step limit changes the map (45 cm against 50 cm), and no stable surface falls between.
  A unit test with a 48 cm step covers it.
- **2026-12-26, reach labels (approved by me).** "hands reach N cm" moves from the top of the dotted
  line to about 10 cm above the surface. One label at a time, for the reached surface nearest the
  centre of my view, kept while I look there. It no longer depends on the level animating.

Climb map simplify (approved 2026-12-27; where these differ from the text above, these apply):

- No dotted lines or floating handprints on the map. The one label reads "hands reach N cm", twice as big, 22 cm above the surface being looked at. Check an item keeps its dotted reach.
- All floor paths start at one spot in front of the user and branch like a tree; no stretch is drawn twice.
- Arcs rise no more than 12 cm above the higher surface, on the map and in Check an item.
- Each surface has one smooth outline with a soft fill.
- The heading and age control never overlap an arc, footprint or label. They are drawn smaller on the map.
- On the same scan, an older age never reaches fewer surfaces.
- Anything less than 10 cm above the floor counts as floor, not a climb.

- **2026-12-27, UI and steps round (approved by me).** Where these differ from the text above, these apply:
  - **One panel**, about 36 cm wide at 100 cm: status, four age pills (12, 18, 24, 36 months, each about
    7 x 4.5 cm, 1 cm apart), then "Check an item" / "Back to map".
  - **Movable:** pinch and drag its top bar or empty background (buttons don't start a drag). When it is
    placed, its centre is within 5 degrees sideways and 10 degrees up or down of the middle of my view and
    the whole panel is in view. It keeps the place I gave it, glides back if I turn more than 15 degrees,
    and never moves while aimed at or held.
  - **Minimise:** a minus at the top left (3 x 3 cm) shrinks it in 0.25 s to a 5 x 5 cm round gear with the
    current answer in one small line below. The gear restores it in the same place.
  - **Ages (my assumptions, not research facts):** 12 months: max step 30 cm, reach 87 cm. 18: 45, 95.
    24: 50, 101. 36: 50, 112.
  - **Steps:** every climb has a numbered badge. Only the step I'm looking at also shows "up N cm (limit M)",
    from the scanned heights and the age's rule.
  - **Motion and sound:** footprints appear one by one, arcs draw themselves upward, badges pop in as the
    climb reaches them, and a soft chime plays with the answer.
- **2026-12-27, fixed panel (approved by me).** Replaces the movable panel; where these differ from
  the text above, these apply:
  - **Removed:** dragging and glide-back.
  - **Fixed** in the top-left corner of my view, 2 cm inside the edges, at 100 cm. It stays there when
    I turn my head.
  - **Compact:** about 19 cm wide and no more than 24 cm tall. Age pills in a 2 x 2 grid (12, 18 / 24,
    36), each 7 x 4 cm, 1 cm apart.
  - **Minimise:** the minus shrinks it to a 5 x 5 cm gear in the same corner, with the short answer
    under it. The gear restores it.
  - **No climbs:** "Nothing to climb. Hands still reach N cm from the floor", N being that age's reach.
  - **Overlap:** with the gear showing, no footprint, badge or label sits behind it. With the panel
    open, overlap is allowed, but the whole panel is in view.

- **2026-12-30, wording and ages (asked for by me).** The text above now matches the Lens: ages 12
  to 36 months with four buttons (was 18 to 36 with a three-stop slider); "child reaches N cm" (was
  "hands reach N cm"); "No route found. This is not a safety check" (was "No route found in what
  you scanned"); one fixed panel (was a separate age control that glided after me). The dated
  entries above keep the wording of their day.

- **2026-12-30, wording and readability (asked for by me).** Where these differ from the text above,
  these apply:
  - Answers say what they rest on: "Estimated reachable by climbing", "Within reach, estimated, from
    the floor", "No route found in scanned area, not a safety check", "No climb found in scanned
    area", "Scan incomplete, look around".
  - The panel carries "Estimate only, not a safety check", replaced by "Simulation: N surface(s)
    removed" while something is removed. The ages are marked illustrative.
  - "Move this away" is now "Try without this", and "Moved away" is "Removed in Lens, pinch to undo".
  - The step label reads "step up N cm (model limit M)" and "est. reach N cm".
  - A pinch that hits no surface says so.
  - Route rules and numbers are unchanged.

## Out of scope
- Object recognition.
- Actually detecting moved furniture.
- A virtual child.
- Hazard lists.
- Saving.
- More than one item.
- Never say "safe".

## Risks and open questions
- Footprints to every reached surface may crowd the view in a room with many climbable surfaces.
- The age, step, gap and reach rules are my assumptions, not research facts.
- Only what has been looked at is found. "No route found" does not mean there is none.
- The spike missed some things (a TV bench and wall shelves in Colorful Home), and heights moved 1-3 cm between runs, so a surface near a limit can change the answer.
- Either room might have few spots where moving one step changes the result.
- Feel unproven without real glasses: scanning effort, pinching far surfaces, comfort, and how real surfaces scan.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Build fresh in this project. `~/specs/smoke-test/smoke-test/Assets/Scripts/RoomScan.ts` may be read to learn from, not copied.
- Run every done criterion in both Sunlit Room and Colorful Home, and report each room separately.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 2 minutes of your Lens in the preview, public on YouTube. Your repo, with your Lens Studio project and this `devpost/` folder, may be public, or private and shared with testing@devpost.com and jholmes@devpost.com. Details are on the hackathon site: https://learn-specs.devpost.com/resources
