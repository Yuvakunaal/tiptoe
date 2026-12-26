---
status: approved
---

# Design brief: Tiptoe

For parents of toddlers aged 18 months to 3 years. You put something up high, but your child grows and learns to climb. "Your safe spot expires." Tiptoe shows how a toddler could climb the room's own surfaces to it.

## The one spatial moment
Footprints climb the room's own surfaces to where I hid something.

The full journey:
1. I look around. Found surfaces glow briefly.
2. I pinch a spot on any surface to hide the item there.
3. I pick an age: 18, 24 or 36 months.
4. Footprints walk the route, or it says "No route found in what you scanned".
5. I pinch a step and choose "Move this away": it dims and the route updates within 2 s. I pinch it again to restore it.

## Why it belongs on glasses
- Uses: shares your view; draws in the world; leaves your body free.
- Why it's better than the phone or laptop version: the route is drawn at real size on the surfaces around you, found as you look.

## Product or overlay
- Type: overlay on the room.
- What the real version would sense: level surfaces and their heights. It never recognises what an object is.
- Stand-in for the preview: the room is a Lens Studio Preview room. Surfaces are found with World Query. Moving furniture is a pinch.

## Route rules
These are my assumptions, not research facts.

| Age | Max step up | Reach |
|---|---|---|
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
- Fewest hops wins, then shortest (default). The current route is kept while it still works (default).
- **Within reach from the floor:** footprints walk straight to the item on the floor, a handprint appears on it, and the text reads "Within reach from the floor." No climb is shown. Changing the age rechecks it.
- **No route:** the text reads "No route found in what you scanned". No partial climb is shown (default).

## Where things live
- Where the user is looking during the main task: around their own height and below, at the hiding spot and the surfaces leading to it, from wherever they stand.
- Surface glow: on each found level surface, about 1 s, once (default).
- Item: a small glowing marker at the pinched spot, with a pinch area about 15 cm across (default).
- Footprints: glowing light-teal child footprints, 12 cm long, on the floor and on the steps.
- Handprint: small, on the item.
- Age slider: three big stops, 18 cm wide, placed 75 cm in front of me and a little below eye level when I hide the item, then stays put (default).
- "Move this away": one button just above the pinched step, facing me (default).
- Moved-away surface: faint outline with "Moved away" (default).
- Text: one line at most, light colour, near the item or the step it's about (default).

## Hands and input
- Hide the item: pinch a spot on any surface.
- Change the age: pinch and drag the slider (default).
- Move furniture away: pinch a step in the current route, then pinch "Move this away".
- Restore: pinch the moved-away surface.
- Hide somewhere else: pinch the hidden item. It lifts and the text reads "Pinch a new spot." The next pinch on any surface hides it there. Until then, pinching the item again puts it back.
- Any other surface does nothing when pinched. The surface holding the item can't be moved away.
- Hiding on a moved-away surface restores that surface (default). Other moved-away surfaces stay moved away (default).
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none.

## When things show
- On opening: "Look around, including the floor" (default). Each surface glows briefly when first found.
- After the first look: "Pinch a spot to hide something" once the floor and one other surface are found (default).
- After hiding: the slider appears at 18 months (default), then the footprints walk in one print every 0.4 s with a soft tap (default).
- Scanning carries on quietly. If there is no route, a newly found surface rechecks it (default).
- When the age or the surfaces change: the old prints fade and the new result starts.
- Footprints always start on the floor inside my view. If the route is out of view, a small arrow points to it, with a tap from that direction, and the footprints wait until I look there (default).
- If no floor is in view, the arrow points down and the walk starts when the floor comes into view (default).
- Colours: light only.

## Done criteria
Each must pass in BOTH Sunlit Room and Colorful Home. Times start when I release the pinch. Test spots are picked in each room and written down (default).
1. **Scan:** as I look around, level surfaces at different heights glow briefly, each within 2 s of being in view. There are no footprints or slider before I hide something.
2. **Climb:** I hide the item on a spot that needs a climb. Within 1 s of the pinch, either the first print appears or "Looking..." shows. Once the scan has settled, the first print appears within 1 s. The prints go up real surfaces, and a handprint appears on the item.
3. **Age:** in each room, a written-down spot gives a different answer at 18 and at 36 months: no route against a route, or a climb against "Within reach from the floor". Real scanned heights are checked before the spot is picked. A flat surface is used if one gives this; if none does, I hide the item on a wall by pinching it.
4. **Move and restore:** I pinch a step and "Move this away": it dims, and within 2 s the route updates. A different route or "No route found in what you scanned" both count. If the new route is out of view, an arrow points to it. Pinching the dimmed surface brings a route back within 2 s.
5. **Hide again:** I pinch the item and it says "Pinch a new spot." Pinching the item again puts it back. Pinching it once more and then a high spot nothing reaches gives "No route found in what you scanned".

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

## Out of scope
- Object recognition.
- Actually detecting moved furniture.
- A virtual child.
- Hazard lists.
- Saving.
- More than one item.
- Never say "safe".

## Risks and open questions
- The age, step, gap and reach rules are my assumptions, not research facts.
- Only what has been looked at is found. "No route found in what you scanned" does not mean there is none.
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
