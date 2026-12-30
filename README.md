# Tiptoe

A Specs Lens for parents of toddlers aged 12 to 36 months. It draws a **climb map** of your
room: every surface the glasses found that a child of the chosen age could climb onto, and the
way up to each. A second mode, **Check an item**, answers whether a child could reach one spot.

The Lens shows possible routes. It can't show that none exists in real life.

The design brief is in [devpost/design-brief.md](devpost/design-brief.md).

## About

## How to open

1. Clone with [Git LFS](https://git-lfs.com) installed. Some binary files are stored in LFS. If
   they look like small text pointers, run `git lfs pull`.
2. Open `Base Template.esproj` in Lens Studio 5.26.0.
3. In the Preview panel, set the device to SPECS (SPECS 27), the input to Interactive, and the
   room to Colorful Home or Sunlit Room.
4. Look around, including the floor. A click is a pinch. WASD moves, Q and E go down and up,
   right-drag or hold Shift to look around.

## The panel

One panel sits in the top-left corner of your view and stays there as you turn. It holds:

- the answer, in large text;
- four age buttons, **12, 18, 24 and 36 months** (18 is chosen at the start);
- one button, "Check an item" or "Back to map";
- in Check an item, the reason for the answer on one or two cards.

The minus button shrinks the panel to a small gear with the answer in a few words under it.
Pinch the gear to open the panel again.

## The climb map

The map is the main mode. It opens once the Lens has seen the floor.

1. Look around, including the floor. The panel reads "N surfaces, Reachable by climbing".
2. Pinch an age. The map is drawn again for that age.
3. Footprints start at one spot on the floor in front of you and branch like a tree. From the end
   of a branch, an arc and two hands go up onto each surface, and a numbered badge counts the steps.
4. Each surface has an outline tinted by level: teal for one climb, amber for two, pink for three
   or more.
5. Look at a surface to read "climbs N cm (can manage M)" and "child reaches N cm", which is its
   height plus the child's reach. That climb stands out and the others dim.
6. Pinch a footprint on furniture, then "Move this away". The map is drawn again without that
   surface, which keeps a faint outline with a **"Moved away"** tag. Pinch the tag or the surface
   to bring it back.

## Check an item

1. Press "Check an item". The map hides and the panel reads "Pinch a spot".
2. Pinch a spot on any surface or wall. "Looking..." shows while the scan round it is still
   filling in.
3. Footprints walk to the item, with a dotted line up to it. A climb shows an arc from each level
   to the next, with both hands on the edge. The panel reads one of:
   - "N steps, Reachable by climbing";
   - "Within reach from the floor";
   - "No route found, This is not a safety check". It only knows what you have scanned.
4. The cards show "Item height" beside "Child reaches". Where there is no spot to stand by the
   item, one card says so and gives the item's height.
5. Change the age, move furniture away, or pinch the item to hide it somewhere else.
6. Press "Back to map".

## What is simulated

- **Nothing is recognised.** The Lens sees level surfaces and their heights, not what they are.
- **Moving furniture** is only marked in the Lens. It does not notice real furniture moving.
- **No SPECS device was used.** Everything here was run in Lens Studio's Preview, with
  simulated hands. World Query there covers only what the preview camera sees.
- **Looking away** is faked in one test by pausing device tracking and turning the camera.

## The route rules are our assumptions

The reach and step numbers below are **our assumptions, not research**.

| Age | Max step up | Reach |
|---|---|---|
| 12 months | 30 cm | 87 cm |
| 18 months | 45 cm | 95 cm |
| 24 months | 50 cm | 101 cm |
| 36 months | 50 cm | 112 cm |

- Max gap between surfaces: 30 cm. Reach is no more than 30 cm sideways.
- Anything less than 10 cm above the floor counts as floor, not a climb.
- Heights within 3 cm are one surface. Patches under 20 x 20 cm are ignored.
- The floor is the lowest large surface seen. A lower one found later takes its place.
- Check an item: fewest hops wins, then shortest. The current route is kept while it still works.
- A child can't reach through the surface holding the item, gaps in its scan included.
- A child can't stand under furniture, in an unscanned gap inside it, or within 14 cm of a wall
  that holds the item.
- Check an item gives no answer until the scan within 1 m of the spot has held still for about 1 s.

A child never stands under or inside a raised surface: no footprint, standing point or arc start
lies within 10 cm of a scanned surface that is higher than where the child is, seen from above, and
the dotted reach line goes past furniture, not through it. The 10 cm applies when a route is planned.
If the scan grows afterwards, what is drawn may end up closer than that, but not inside a surface's
outline. One exception: a climb already on the map is not removed, so if the scan grows over its
start and there is no other place to start, the old one stays.

It is also **my assumption** that behind furniture holding the item, a child only stands on floor the
scan saw. There is usually a wall there, which the scan does not report.

## Known limits

- The map shows only what has been scanned, and counts can differ from one launch to the next.
  Small patches, such as the top of a speaker, come and go. A surface lost by the scan stays on
  the map for 3 s.
- A surface scanned late joins the map late, out of level order.
- Floor footprints behind furniture can look as if they are on it: the display hides nothing
  behind real objects.
- Neither test room has a surface three climbs up.

## Tests

LEAF scenarios in Preview, in both rooms. Every result, fails included:
[devpost/test-results.md](devpost/test-results.md). Test spots and camera poses:
[devpost/test-spots.md](devpost/test-spots.md).

Unit tests for the route and surface logic, from the repo root with Node 24.2.0:

```sh
node --test tests/route.test.ts
```

They cover [RouteLogic.ts](Assets/Scripts/RouteLogic.ts) and
[Surfaces.ts](Assets/Scripts/Surfaces.ts), which have no Lens Studio imports. Node may print
warnings about type stripping and module type.

## AI workflow

1. **plan-lens**: a short interview that produced the design brief.
2. **CLAD**: Claude Code built the Lens from that brief, using the Lens Studio MCP to edit the
   project, run the Preview and run the LEAF scenarios.
