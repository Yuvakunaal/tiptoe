---
status: approved
---

# Design brief: Tiptoe

For parents of toddlers aged 18 months to 3 years. You put something like medicine up high, but your child grows and learns to climb. "Your safe spot expires." Tiptoe shows how a toddler could climb to it.

## The one spatial moment
I drag the chair away, and the footprints find another way to the medicine box, by the toy box, walking in print by print on the floor and furniture.

The full journey:
1. I pinch the thing I'm hiding (a medicine box on a 170 cm shelf).
2. At 18 months the footprints stop short.
3. I slide the age to 24 months: they go chair, counter, and a small handprint appears on the box.
4. I drag the chair away: they find another way, by the toy box.
5. I drag the toy box away too: the footprints sit down and fade, and it says "No route with the furniture you marked".

## Why it belongs on glasses
- Uses: draws in the world; leaves your body free.
- Why it's better than the phone or laptop version: the route is drawn at real size on your own floor and furniture, seen whole from where you stand, and on real glasses you move the chair with your own hands. (default)

## Product or overlay
- Type: overlay on the room.
- What the real version would sense: nothing is recognised. I mark the furniture by hand.
- Stand-in for the preview: labelled blocks for furniture already marked (chair 45 cm, toy box 45 cm, counter 95 cm), each with a small "marked" label. I drag the blocks from where I stand. On real glasses I'd move the chair by hand, mark its new spot, then step back.

## Route rules
These are my assumptions, not research facts.

| Age | Max step up | Reach |
|---|---|---|
| 18 months | 45 cm | 95 cm |
| 24 months | 50 cm | 101 cm |
| 36 months | 50 cm | 112 cm |

- Max gap between surfaces: 30 cm.
- Fewest hops wins, then shortest.
- Keep the current route while it still works.

## Where things live
- Where the user is looking during the main task: standing 3.3 m from the counter, facing it, looking about 12 degrees down. Assumed eye height 160 cm (default). The whole route, from the first floor print to the handprint on the box, is in view at once.
- Room layout: the counter is 3.3 m in front of where the user starts and everything stays fixed in the room. Block positions are chosen so the journey above works under the route rules: the chair route and the toy box route each have gaps of 30 cm or less, and neither block in its moved-away spot offers a route. (default)
- Medicine box: on a 170 cm shelf by the counter. 30 cm pinch area, with a slow glowing ring until pinched.
- Footprints: glowing light-teal child footprints, 12 cm long, on the floor and furniture. The first floor print starts no more than 80 cm in front of the counter.
- Handprint: small, on the box.
- Age slider: 75 cm from the user, about 8 cm below eye level and 11 cm left of centre, over the empty wall between the counter and the shelf. 18 cm wide with three big stops (18, 24, 36 months), 6 cm apart. It doesn't follow the head.
- Age tab: the shrunk slider, 10 cm (wide enough for its text), same spot, showing the current age (like "24 mo").
- Text: one line at most, light colour. "Pinch what you're hiding" sits near the box. Later lines sit near the slider or route without covering them (default).

## Hands and input
- Choose what to hide: pinch the box.
- Change the age: pinch and drag the slider. Pinch the tab to reopen it.
- Move furniture: drag the chair or toy box block.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none.

## When things show
- On opening: the room, the marked blocks, the box with its glowing ring, and "Pinch what you're hiding". No footprints, no slider, no menu, no tutorial screen.
- After pinching the box: the ring turns solid, the line disappears, and the slider appears set to 18 months. 0.5 s later the first footprint lands, then one every 0.4 s with a soft tap from where each print lands.
- At 18 months: they climb the chair, stop, and can't reach. The slider handle pulses and one line says "Now try 24 months".
- Slider: 3 s after I let go it shrinks to the tab. The route recalculates when I release.
- When furniture moves and the route changes: the old footprints fade, 1 s pause, then the new route walks in print by print with taps.
- When the age changes: the old prints clear and the new route starts within 1 s, with no added pause.
- No route: the footprints sit down and fade, and it says "No route with the furniture you marked".
- If something needs attention out of view: when the start of a new route is outside the view, a small arrow at the edge points to it, one tap plays from that direction, and the footprints wait until I look there before walking. The same covers any print or the box falling outside the view.
- Colours: light only.

## Done criteria
Each one can be checked in Lens Studio's preview. The clock starts the moment I release the pinch. Five checks is the limit.
1. Before I pinch the box there are no footprints and no slider. At 18 months no footprint reaches the box.
2. I release the slider at 24 months: the first footprint appears within 1 s, and the handprint is on the box within 8 s.
3. I release the chair more than 30 cm from the counter: the old prints fade, and within 2 s the first print of the toy box route appears. If that spot is outside my view, the arrow and tap come within 2 s instead, and the first print lands within 1 s of me looking there.
4. I release the toy box away too: within 2 s the old prints are gone and "No route with the furniture you marked" is visible.
5. Putting the chair back brings a route back.

## Out of scope
- Object recognition.
- A virtual child.
- Hazard lists.
- Saving.
- More than one target.
- Never say the room is "safe".

## Risks and open questions
- The age, step, gap and reach rules are my assumptions, not research facts. The Lens shows a possible route; it can't show that none exists in real life.
- The view fits with little to spare: at 3.3 m and 12 degrees down, the top edge is about 195 cm at the counter, and the floor comes into view about 2.7 m from the user. A different eye height or gaze changes this.
- The route sits well past the usual 0.6 to 1.6 m comfort range, and 12 cm prints may look small from 3.3 m.
- Polish, not a must-have: the slider shrinking to a tab.
- Feel unproven without real glasses: pinching from 3.3 m, reading the route, comfort, and marking moved furniture by hand.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- The preview camera starts 160 cm above the floor, 3.3 m from the counter, looking 12 degrees down.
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
