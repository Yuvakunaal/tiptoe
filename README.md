# Tiptoe

**See your room from a toddler's climbing perspective.**

Tiptoe is a Specs Lens for parents of children aged 12 to 36 months. Look around a room and it draws
footprints, handholds and numbered steps onto the furniture, showing where a child of the chosen age
could climb. Pinch a spot where something is kept and it shows a way there, if it finds one.

It gives an estimate from what the glasses have scanned. It is not a safety check.

![The climb map in a dining room: footprints on the floor lead to two chairs and a stool, arcs and numbered badges show the steps up onto each seat and the table](devpost/screenshots/colorful-map-36.png)

*The climb map at 36 months, in Lens Studio's Preview. All pictures here are unedited Preview captures.*

Built for [Learn AR with SPECS](https://learn-specs.devpost.com/) (Round 3).
[Design brief](devpost/design-brief.md) · [Test results](devpost/test-results.md) · [Demo walkthrough](devpost/demo-walkthrough.md)

## The problem

A shelf that looks out of reach from adult height may not be, once there is a chair beside it. Judging
that means adding up seat heights, gaps and a small child's reach, from a viewpoint much higher than
theirs.

## What Tiptoe does

- **Climb map.** Every scanned surface the model says a child could get onto, with the way up and the
  number of climbs.
- **Age presets.** 12, 18, 24 and 36 months. Each changes the step and reach limits, and the map is
  drawn again.
- **Check an item.** Pinch a spot. Tiptoe answers: within estimated floor reach, reachable by climbing
  (with the route), or no route found in the scanned area.
- **Try without this.** Take a piece of furniture out of the calculation and see the route change. It
  is a simulation: nothing in the room moves, and a pinch puts it back.

## Why AR

The answer is about particular places in a particular room: this chair, then that table. On glasses
the route is drawn on the furniture itself, at its real height, while both hands are free to move the
chair. A list of measurements or a floor plan would leave the parent to do that mapping.

## In the room

### Age changes the map

| 12 months | 18 months |
|---|---|
| <img src="devpost/screenshots/colorful-map-12.png" alt="At 12 months the panel reads No climb found in scanned area and nothing is drawn on the furniture" width="420"> | <img src="devpost/screenshots/colorful-map-18.png" alt="At 18 months the same view shows footprints and arcs up onto chairs, a stool and the table" width="420"> |
| No climb found in the scanned area: the seats are above the 30 cm step limit. | The same view with a 45 cm step limit. |

### Checking one item

| Reachable by climbing | Within floor reach |
|---|---|
| <img src="devpost/screenshots/colorful-check-36.png" alt="Footprints lead to a chair, arcs go up to the seat and then the table; the panel reads 2 steps" width="420"> | <img src="devpost/screenshots/colorful-within-reach.png" alt="Footprints walk to a spot and a dotted line goes up to a hand marker; the panel reads Within reach, item 103 cm, estimated reach 112 cm" width="420"> |
| Two climbs, chair then table. | No climbing needed by the model: 103 cm against 112 cm of reach. |

### Trying without the chair

| Before | After |
|---|---|
| <img src="devpost/screenshots/colorful-move-button.png" alt="A route over the near chair to the table, with a Try without this button by a footprint" width="420"> | <img src="devpost/screenshots/colorful-moved-away.png" alt="The near chair is outlined and labelled Removed in Lens, and the route now goes over another chair; the panel notes that one surface is removed" width="420"> |
| A route over one chair. | Without it, another way is found. The panel says a surface is removed. |

The same views in a second room are in [devpost/screenshots/](devpost/screenshots/) (`sunlit-*`).

## How it works

```mermaid
flowchart LR
  A[World Query<br/>hit tests] --> B[Level hits on a<br/>10 cm grid]
  B --> C[Surfaces and floor]
  C --> D[Climb graph for<br/>the chosen age]
  D --> E[Climb map]
  D --> F[Route to a<br/>pinched spot]
  E --> G[Footprints, arcs,<br/>badges, panel]
  F --> G
```

1. **Scan.** Rays are cast into the view, and hits on level surfaces are kept
   ([Tiptoe.ts](Assets/Scripts/Tiptoe.ts)).
2. **Surfaces.** Hits are grouped on a 10 cm grid. The lowest large surface is the floor
   ([Surfaces.ts](Assets/Scripts/Surfaces.ts)).
3. **Routes.** A surface is climbable if it is within the step and gap limits from the floor or from
   another climbable surface. For an item, the fewest climbs wins, then the shortest walk
   ([RouteLogic.ts](Assets/Scripts/RouteLogic.ts)).
4. **Drawing.** Floor paths keep 10 cm clear of furniture where there is room, and branch from one
   spot ([MapView.ts](Assets/Scripts/MapView.ts)).

### The model's limits

These numbers are **illustrative assumptions, not research**.

| Age | Max step up | Reach |
|---|---|---|
| 12 months | 30 cm | 87 cm |
| 18 months | 45 cm | 95 cm |
| 24 months | 50 cm | 101 cm |
| 36 months | 50 cm | 112 cm |

- Gap between surfaces: 30 cm at most. Sideways reach: 30 cm at most.
- Less than 10 cm above the floor counts as floor. Heights within 3 cm are one surface.
- Patches under 20 x 20 cm are ignored.
- A child can't reach through a surface, or stand under furniture.
- Behind furniture holding an item, a child only stands on floor that was scanned.

## Built with

| Part | Used |
|---|---|
| Editor | Lens Studio 5.26.0 |
| Target | SPECS 27 |
| Language | TypeScript |
| Scanning | World Query hit tests |
| Input and UI | InteractionKit, UIKit |
| In-Lens tests | LEAF |
| Unit tests | Node 24.2.0, `node --test` |

## Getting started

No glasses are needed: everything here runs in Lens Studio's Preview.

1. Install [Git LFS](https://git-lfs.com), then clone. If binary files look like small text pointers,
   run `git lfs pull`.
2. Open `Base Template.esproj` in Lens Studio 5.26.0.
3. In the Preview panel set the device to SPECS 27, the input to Interactive, and the room to
   Colorful Home or Sunlit Room.
4. Look around, including the floor. A click is a pinch. WASD moves, Q and E go down and up,
   right-drag or hold Shift to look.
5. Press an age. Press "Check an item", pinch a spot, then pinch a footprint on furniture and press
   "Try without this".

The panel sits in the top-left of the view. Its minus button shrinks it to a small gear with a
one-line answer.

## Tests

```sh
node --test tests/route.test.ts
```

51 unit tests of the route and surface logic. Node may print warnings about type stripping.

38 LEAF scenarios drive the Lens in Preview, in Colorful Home and Sunlit Room. About half mainly set
up a view for a picture. On the final code each passed at least once in each room. Not all pass every
time: the map test `m1_map` passed 7 of 8 runs in Colorful Home (one surface was drawn late), and
some runs hang just after a recompile or room change. Every result, failures included, is in
[devpost/test-results.md](devpost/test-results.md); camera poses are in
[devpost/test-spots.md](devpost/test-spots.md).

## Privacy and limitations

Tiptoe's scripts make no network requests, read no camera frames or microphone, and save nothing
between launches. They use surface hit tests and hand input. The project also contains test tooling,
which is not part of the experience.

- **Not a safety assessment.** It does not replace supervision or childproofing.
- **Not tested on glasses.** Legibility, scanning and hand input on a headset are unverified.
- **Only what has been scanned.** Hidden, unscanned or thin things are missed, and "no route found"
  does not mean there is none. Counts can differ between scans, and small patches can come and go.
- **Nothing is recognised.** The Lens knows level surfaces and heights, not what they are, how stable
  they are, or whether they move.
- **Removal is simulated.** It does not notice real furniture being moved.
- **Children differ.** Pulling up drawers, dragging a stool, jumping and many other things are not
  modelled.
- The display cannot hide things behind real objects, so floor prints behind furniture can look as if
  they are on it.

## How it was made

The design brief came from the **plan-lens** interview. **CLAD** (Claude Code with the Lens Studio
MCP) built the Lens from it, ran the Preview and ran the tests.
