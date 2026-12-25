# Tiptoe

A Specs Lens for parents of toddlers aged 18 months to 3 years. You pinch the thing you put up high, pick an age, and child footprints show one way a toddler could climb to it. Move the marked furniture and the route changes.

The Lens shows a possible route. It can't show that none exists in real life.

The design brief is in [devpost/design-brief.md](devpost/design-brief.md).

## About

## How to open

1. Clone with [Git LFS](https://git-lfs.com) installed. The files in `Assets/` and `Packages/` are stored in LFS. If they look like small text pointers, run `git lfs pull`.
2. Open `Base Template.esproj` in Lens Studio 5.26.0.
3. In the Preview panel, set the device to SPECS (SPECS 27) and the input to Interactive.
4. Pinch the medicine box (click it), use the slider to change the age, and drag the chair or toy box. WASD moves, Q and E go down and up, right-drag or hold Shift to look around.

## What is simulated

- **Nothing is recognised.** The chair (45 cm), toy box (45 cm) and counter (95 cm) are labelled blocks marking furniture by hand. The shelf (170 cm) and medicine box are placed in the scene.
- **Moving furniture** means dragging a block. The intended use on glasses is to move the real chair, mark its new spot and step back; that is not built or tried.
- **No SPECS device was used.** Everything here was run in Lens Studio's Preview, with a mouse or simulated hands.
- **Looking away** is faked in the tests by pausing device tracking and turning the preview camera.

## The route rules are our assumptions

The reach and step numbers below are **our assumptions, not research**.

| Age | Max step up | Reach |
|---|---|---|
| 18 months | 45 cm | 95 cm |
| 24 months | 50 cm | 101 cm |
| 36 months | 50 cm | 112 cm |

- Max gap between surfaces: 30 cm (also an assumption).
- Fewest hops wins, then shortest.
- The current route is kept while it still works.
- A climb that stops short is shown only at 18 months, and only when 24 months would reach.

## Test results

2026-12-25, Lens Studio 5.26.0 Preview:

- LEAF scenarios: 15 of 15 passed (6 for the brief's five done criteria, 4 extra, 5 edge cases). Lines in [devpost/test-results.md](devpost/test-results.md).
- Unit tests for the route rules: 10 of 10 passed.

## Unit tests

From the repo root, with Node 24.2.0 (the version used):

```sh
node --test tests/route.test.ts
```

They test [Assets/Scripts/RouteLogic.ts](Assets/Scripts/RouteLogic.ts), which has no Lens Studio imports. The room in the test file is a copy of the scene's positions, so update both together. Node may print warnings about type stripping and module type.

## AI workflow

1. **plan-lens**: a short interview that produced the design brief.
2. **CLAD**: Claude Code built the Lens from that brief, using the Lens Studio MCP to edit the project, run the Preview and run the LEAF scenarios.
