// Run from the repo root: node --test tests/route.test.ts
import {test} from "node:test"
import assert from "node:assert/strict"
import {findRoute, planSteps, nearest, walkEnd, climbEdge, outlineHolding, climbMap, climbSteps, floorTree, smoothOutline, stepRises, upLine, nothingLine, reachLine, trunkKey, RULES} from "../Assets/Scripts/RouteLogic.ts"
import type {Age, Item, Reached, Top} from "../Assets/Scripts/RouteLogic.ts"
import {Grid, floorOf, keepRecent} from "../Assets/Scripts/Surfaces.ts"

/** A flat rectangle of 10 cm squares, from its corner. */
function top(id: number, h: number, x0: number, z0: number, w: number, d: number, moved = false): Top {
  const cells = []
  for (let x = x0 + 5; x < x0 + w; x += 10) for (let z = z0 + 5; z < z0 + d; z += 10) cells.push({x, z})
  return {id, h, cells, moved}
}

const START = {x: 0, z: 0}
// A 45 cm seat, then an 85 cm table 20 cm past it.
const SEAT = top(1, 45, 100, 0, 40, 40)
const TABLE = top(2, 85, 160, 0, 80, 60)
const ROOM = [SEAT, TABLE]
/** 50 cm in from the table's near edge, 175 cm up. */
const HIGH: Item = {x: 215, z: 20, h: 175}
const route = (item: Item, age: Age, room = ROOM, current: number[] = []) => findRoute(room, item, age, START, current)

test("climbs seat then table to a high spot", () => {
  for (const age of [18, 24, 36] as Age[]) assert.deepEqual(route(HIGH, age), {kind: "climb", ids: [1, 2]})
})

test("within reach from the floor at 36 months, a climb at 18", () => {
  const item = {x: 165, z: 0, h: 105}
  assert.equal(route(item, 36).kind, "floor")
  assert.deepEqual(route(item, 18), {kind: "climb", ids: [1]})
})

test("reach from the floor is no more than 30 cm sideways over a low surface", () => {
  assert.equal(route({x: 200, z: 30, h: 90}, 36).kind, "climb")
  assert.equal(route({x: 170, z: 30, h: 90}, 36, [SEAT]).kind, "floor")
  // With the table there too, the 20 cm between them is within 10 cm of one or the other.
  assert.equal(route({x: 170, z: 30, h: 90}, 36).kind, "climb")
})

test("no standing in a narrow slot between furniture and a wall", () => {
  const sideboard = top(5, 37, 100, 0, 200, 40)
  // The wall is 13 cm past the back of the sideboard's scanned squares.
  const item = {x: 200, z: 53, h: 105, facing: {x: 0, z: -1}}
  assert.deepEqual(route(item, 36, [sideboard]), {kind: "climb", ids: [5]})
})

test("a 50 cm step is too high at 18 months", () => {
  const room = [top(1, 48, 100, 0, 40, 40)]
  const item = {x: 120, z: 20, h: 143}
  assert.equal(route(item, 18, room).kind, "none")
  assert.equal(route(item, 24, room).kind, "climb")
})

test("a gap over 30 cm is not crossed", () => {
  assert.equal(route(HIGH, 36, [SEAT, top(2, 85, 180, 0, 80, 60)]).kind, "none")
})

test("moved surfaces are not climbed", () => {
  assert.equal(route(HIGH, 36, [{...SEAT, moved: true}, TABLE]).kind, "none")
})

test("fewest hops wins, and the current route is kept while it works", () => {
  const two = top(3, 45, 100, -60, 40, 40)
  const other = top(4, 45, 150, 70, 40, 40)
  const room = [SEAT, TABLE, two, other]
  const first = route(HIGH, 24, room)
  assert.equal(first.ids.length, 2)
  assert.deepEqual(route(HIGH, 24, room, [4, 2]).ids, [4, 2])
  assert.deepEqual(route(HIGH, 24, [SEAT, TABLE, {...other, moved: true}], [4, 2]).ids, [1, 2])
})

test("a spot nothing reaches", () => {
  assert.equal(route({x: 200, z: 30, h: 260}, 36).kind, "none")
  assert.deepEqual(planSteps({kind: "none", ids: []}, ROOM, HIGH, START), [])
})

test("prints on a surface sit on squares that were seen", () => {
  const r = route(HIGH, 24)
  for (const s of planSteps(r, ROOM, HIGH, START)) {
    if (s.on) assert.equal(nearest(ROOM.find((t) => t.id === s.on)!, s).distance, 0)
    else assert.equal(s.h, 0)
  }
})

function scan(grid: Grid, y: number, x0: number, z0: number, w: number, d: number) {
  for (let x = x0 + 5; x < x0 + w; x += 10) for (let z = z0 + 5; z < z0 + d; z += 10) grid.add(x, y, z)
}

test("surfaces are separated by height and connection; small patches are ignored", () => {
  const grid = new Grid()
  scan(grid, -135, 0, 0, 100, 100) // floor
  scan(grid, -90, 0, 120, 30, 30)
  scan(grid, -90, 80, 120, 30, 30) // same height, not connected
  scan(grid, -40, 0, 200, 10, 40) // too narrow
  const found = grid.surfaces()
  assert.equal(found.length, 3)
  assert.equal(floorOf(found)!.y, -135)
  assert.ok(found.every((s) => s.isNew))
})

test("ids and moved state stay as the scan grows", () => {
  const grid = new Grid()
  scan(grid, -90, 0, 0, 30, 30)
  const id = grid.surfaces()[0].id
  grid.setMoved(id, true)
  scan(grid, -89, 30, 0, 30, 30)
  const after = grid.surfaces()
  assert.equal(after.length, 1)
  assert.deepEqual([after[0].id, after[0].moved, after[0].isNew, after[0].cells.length], [id, true, false, 18])
})

test("a gap in the scan of a table top is not a place to reach up through", () => {
  // Two pieces of one table with a 20 x 30 cm unscanned patch between them.
  const ring = [
    top(5, 72, 100, 0, 30, 90),
    top(6, 73, 150, 0, 30, 90),
    top(7, 72, 130, 0, 20, 30),
    top(8, 73, 130, 60, 20, 30),
  ]
  assert.notEqual(route({x: 140, z: 45, h: 73}, 36, ring).kind, "floor")
})

test("a table top scanned with a gap in it still needs a climb to its middle", () => {
  const grid = new Grid()
  scan(grid, -60, 0, 0, 80, 120)
  // The same table, but the scan missed a 20 x 20 cm patch beside the item.
  for (let x = 0; x < 80; x += 10) {
    for (let z = 0; z < 120; z += 10) {
      if (x >= 20 && x < 40 && z >= 50 && z < 70) continue
      grid.add(200 + x + 5, -60, z + 5)
    }
  }
  const gappy = grid.surfaces().find((s) => s.cells.some((c) => c.x > 200))!
  assert.equal(gappy.cells.length, 92)
  const table = top(gappy.id, 73, 0, 0, 10, 10)
  table.cells = gappy.cells
  assert.notEqual(route({x: 245, z: 60, h: 73}, 36, [table]).kind, "floor")
})

test("a lower large surface found later becomes the floor and the answer is worked out again", () => {
  const grid = new Grid()
  // A coffee table seen first: the only large surface, so it is taken for the floor.
  scan(grid, -144, 0, -300, 100, 90)
  assert.equal(floorOf(grid.surfaces())!.y, -144)
  const spot = {x: 250, z: 0, y: -144 + 90}
  const answer = () => {
    const found = grid.surfaces()
    const floor = floorOf(found)!.y
    const tops = found.map((s) => ({id: s.id, h: s.y - floor, cells: s.cells, moved: s.moved}))
    return route({x: spot.x, z: spot.z, h: spot.y - floor}, 18, tops).kind
  }
  assert.equal(answer(), "floor")
  scan(grid, -178, 100, -100, 200, 200)
  assert.equal(floorOf(grid.surfaces())!.y, -178)
  // 124 cm above the real floor: out of an 18-month-old's reach.
  assert.equal(answer(), "none")
})

test("the scan near a spot counts as settled only once it stops filling in", () => {
  const grid = new Grid()
  for (let x = 0; x < 100; x += 10) for (let z = 0; z < 100; z += 10) grid.add(x + 5, 0, z + 5, 1)
  assert.equal(grid.settled(50, 50, 100, 0.5), false)
  assert.equal(grid.settled(50, 50, 100, 2), true)
  // A stray square or two does not count; a new patch does.
  grid.add(105, 0, 5, 3)
  assert.equal(grid.settled(50, 50, 100, 2), true)
  for (let z = 15; z < 60; z += 10) grid.add(105, 0, z, 3)
  assert.equal(grid.settled(50, 50, 100, 2), false)
  // Filling in far away does not matter.
  assert.equal(grid.settled(-200, 50, 100, 2), true)
})

const square = (x0: number, x1: number, z0: number, z1: number) => {
  const cells: {x: number; z: number}[] = []
  for (let x = x0; x <= x1; x += 10) for (let z = z0; z <= z1; z += 10) cells.push({x, z})
  return cells
}

test("a walk ends at the seen floor square nearest the item, clear of a chair", () => {
  const item = {x: 0, z: 0, h: 80}
  const floor = {id: 1, h: 0, moved: false, cells: square(-45, 45, 5, 65)}
  const near = walkEnd([floor], item, {x: 0, z: 100})!
  assert.equal(Math.hypot(near.x, near.z), Math.hypot(5, 5))
  const seat = square(-5, 5, 5, 5)
  const end = walkEnd([floor], item, {x: 0, z: 100}, seat)!
  assert.ok(seat.every((c) => Math.hypot(c.x - end.x, c.z - end.z) >= 15), "clear of the seat")
  assert.ok(Math.hypot(end.x, end.z) <= 30, "still within reach")
})

test("a floor answer always has a walk, wherever the walk starts", () => {
  // Cover with small gaps in it, as a half-scanned table top has, and no floor square seen.
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let floorAnswers = 0
  for (let room = 0; room < 300; room++) {
    const top = {id: 2, h: 70, moved: false, cells: square(-45, 45, -45, 45).filter(() => random() > 0.12)}
    const item = {x: 25 + random() * 18, z: random() * 40 - 20, h: 73}
    const from = {x: random() * 400 - 200, z: 150}
    const route = findRoute([top], item, 24, from)
    if (route.kind !== "floor") continue
    floorAnswers++
    const start = {x: random() * 400 - 200, z: random() * 400 - 200}
    assert.ok(planSteps(route, [top], item, start, [], from).length > 0)
  }
  assert.ok(floorAnswers > 0, "the rooms exercise floor answers")
})

test("a child can't reach through the surface holding the item, gaps and all", () => {
  // A table 80 x 100 cm with an open notch in one side, as a half-scanned edge has, and floor seen under it.
  const cells = square(105, 175, 5, 95).filter((c) => !(c.x <= 135 && c.z >= 35 && c.z <= 65))
  const table = {id: 2, h: 73, moved: false, cells}
  const floor = {id: 1, h: 0, moved: false, cells: square(45, 235, -55, 155)}
  // In the middle: every spot within 30 cm sideways is inside the table's outline.
  const middle = {x: 140, z: 50, h: 76}
  assert.equal(outlineHolding([floor, table], middle).length > 2, true)
  assert.notEqual(route(middle, 36, [floor, table]).kind, "floor")
  assert.equal(walkEnd([floor, table], middle, START)?.x ?? null, null)
  // By the edge: reached from floor outside the outline.
  const edge = {x: 110, z: 20, h: 76}
  assert.equal(route(edge, 36, [floor, table]).kind, "floor")
  const end = walkEnd([floor, table], edge, START)!
  assert.ok(end.x < 100 || end.z < 0, "ends outside the outline")
  // An item on a wall is not held by any surface.
  assert.deepEqual(outlineHolding([floor, table], {x: 140, z: 50, h: 105}), [])
})

test("the climbing hand goes on the edge facing the child", () => {
  const at = climbEdge(SEAT, {x: 40, z: 25})
  assert.deepEqual([at.x, at.z, at.headingX, at.headingZ], [105, 25, 1, 0])
})

// ---------------------------------------------------------------- climb map

const levels = (room: Top[], age: Age = 18, current: Reached[] = []) =>
  climbMap(room, age, START, current).map((r) => [r.id, r.level, r.from])

test("map: levels count the climbs from the floor", () => {
  assert.deepEqual(levels(ROOM), [[1, 1, 0], [2, 2, 1]])
})

test("map: unreached surfaces are left out", () => {
  const shelf = top(3, 160, 300, 0, 80, 60)
  const far = top(4, 85, 600, 0, 40, 40)
  assert.deepEqual(levels([SEAT, TABLE, shelf, far]).map((r) => r[0]), [1, 2])
  // The same shelf hung over the table: nobody can stand on the table under it.
  assert.deepEqual(levels([SEAT, TABLE, top(3, 160, 160, 0, 80, 60)]).map((r) => r[0]), [1])
})

test("map: a surface at the same or a lower height is a further level", () => {
  const beside = top(3, 85, 250, 0, 40, 40)
  const lower = top(4, 50, 300, 0, 40, 40)
  assert.deepEqual(levels([SEAT, TABLE, beside, lower]), [[1, 1, 0], [2, 2, 1], [3, 3, 2], [4, 4, 3]])
})

test("map: a 48 cm step is on the map at 24 months and not at 18", () => {
  const room = [top(1, 48, 100, 0, 40, 40)]
  assert.deepEqual(levels(room, 18), [])
  assert.deepEqual(levels(room, 24), [[1, 1, 0]])
})

test("map: moving a surface takes away everything that depended on it", () => {
  assert.deepEqual(levels([{...SEAT, moved: true}, TABLE]), [])
})

test("map: what depended on a moved surface takes another way if there is one", () => {
  const stool = top(3, 40, 250, 0, 40, 40)
  assert.deepEqual(levels([SEAT, TABLE, stool]), [[1, 1, 0], [3, 1, 0], [2, 2, 1]])
  assert.deepEqual(levels([{...SEAT, moved: true}, TABLE, stool]), [[3, 1, 0], [2, 2, 3]])
})

test("map: a surface keeps the way up it had while that works", () => {
  const stool = top(3, 40, 250, 0, 40, 40)
  const had = [{id: 2, level: 2, from: 3}]
  assert.deepEqual(levels([SEAT, TABLE, stool], 18, had)[2], [2, 2, 3])
})

test("map: a climb from the floor walks up to the edge and onto the surface", () => {
  const steps = climbSteps(SEAT, null, START)
  const floor = steps.filter((s) => s.on === 0)
  const on = steps.filter((s) => s.on === 1)
  assert.ok(floor.length >= 3 && on.length >= 2)
  assert.equal(floor.length + on.length, steps.length)
  assert.ok(floor.every((s) => nearest(SEAT, s).distance > 0), "floor prints are outside the surface")
  assert.ok(on.every((s) => nearest(SEAT, s).distance === 0 && s.h === 45))
})

test("map: a climb between surfaces starts on the lower one", () => {
  const steps = climbSteps(TABLE, SEAT, START)
  assert.deepEqual([...new Set(steps.map((s) => s.on))], [1, 2])
  assert.ok(steps.filter((s) => s.on === 1).every((s) => nearest(SEAT, s).distance === 0))
  assert.ok(steps.filter((s) => s.on === 2).every((s) => nearest(TABLE, s).distance === 0))
})

test("map: on the same scan an older age never reaches fewer surfaces", () => {
  // Rooms of random surfaces, the same from run to run.
  let seed = 7
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const ids = (map: Reached[]) => new Set(map.map((r) => r.id))
  for (let room = 0; room < 300; room++) {
    const tops = []
    for (let id = 1; id <= 6; id++) tops.push(top(id, 5 + random(150), random(400), random(200), 20 + 10 * random(8), 20 + 10 * random(6)))
    let had: Reached[] = []
    let fewer = new Set<number>()
    // Each age also keeps the ways up found at the age before, as the Lens does.
    for (const age of [18, 24, 36] as Age[]) {
      had = climbMap(tops, age, START, had)
      for (const id of fewer) assert.ok(ids(had).has(id), `room ${room}: surface ${id} gone at ${age} months`)
      fewer = ids(had)
    }
  }
})

test("map: a surface the scan loses for under 3 seconds is still there", () => {
  const found = (id: number) => ({id, y: id, cells: [], moved: false, isNew: false})
  const memory = new Map()
  const ids = (now: number, list: number[]) => keepRecent(list.map(found), memory, now, 3).map((s) => s.id)
  assert.deepEqual(ids(0, [1, 2]), [1, 2])
  assert.deepEqual(ids(2.9, [1]), [1, 2])
  assert.deepEqual(ids(3.1, [1]), [1])
})

test("map: floor paths are one tree from one spot, with no stretch drawn twice", () => {
  const root = {x: 0, z: 0}
  // Two ends nearly in line, and one off to the side.
  const ends = [{x: 200, z: 0}, {x: 100, z: 5}, {x: 60, z: 120}]
  const tree = floorTree(root, ends)
  const off = (a: {x: number; z: number}, b: {x: number; z: number}) => Math.hypot(a.x - b.x, a.z - b.z)
  for (const end of ends) assert.ok(tree.some((s) => off(s, end) < 0.1), "a footprint at each end")
  // Every footprint but the root has one nearer the root within a stride or so.
  for (const s of tree) if (s.walked > 0) assert.ok(tree.some((p) => p.walked < s.walked && off(p, s) <= 25), "joined to the tree")
  tree.forEach((a, i) => tree.slice(i + 1).forEach((b) => assert.ok(off(a, b) >= 8, "drawn twice")))
  // Far fewer footprints than three separate walks from the root.
  assert.ok(tree.length < ends.reduce((n, e) => n + off(root, e) / 16, 0) * 0.8)
})

test("map: a surface outline is one smooth convex ring", () => {
  const ring = smoothOutline(top(1, 40, 0, 0, 80, 40).cells)
  assert.ok(ring.length > 8)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const c = ring[(i + 2) % ring.length]
    const turn = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x)
    const bend = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * (180 / Math.PI)
    assert.ok(bend < 50, "no sharp corner, bend " + bend)
    assert.ok(a.x >= 0 && a.x <= 80 && a.z >= 0 && a.z <= 40)
  })
})

test("anything less than 10 cm above the floor counts as floor, not a climb", () => {
  const low = top(1, 9.9, 60, 0, 40, 40)
  const step = top(2, 10, 60, 100, 40, 40)
  assert.deepEqual(climbMap([low, step], 36, START).map((r) => r.id), [2])
  // It is not climbed by a route either, and lifts no one's reach.
  assert.equal(findRoute([low], {x: 80, z: 20, h: 118}, 36, START).kind, "none")
  assert.equal(findRoute([step], {x: 80, z: 120, h: 118}, 36, START).kind, "climb")
})

test("12 months: steps of 30 cm at most, reach 87 cm", () => {
  assert.deepEqual(RULES[12], {maxStep: 30, reach: 87})
  const item = {x: 115, z: 20, h: 117}
  // 30 cm up to a seat is a climb; 31 cm is not.
  assert.deepEqual(route(item, 12, [top(1, 30, 100, 0, 40, 40)]), {kind: "climb", ids: [1]})
  assert.equal(route(item, 12, [top(1, 31, 100, 0, 40, 40)]).kind, "none")
  assert.equal(route({x: 165, z: 0, h: 87}, 12, []).kind, "floor")
  assert.equal(route({x: 165, z: 0, h: 88}, 12, []).kind, "none")
  assert.deepEqual(climbMap(ROOM, 12, START), [])
})

test("a 12 month old never reaches more surfaces than an 18 month old", () => {
  const room = [top(1, 28, 100, 0, 40, 40), top(2, 55, 150, 0, 60, 60), top(3, 45, 100, 100, 40, 40)]
  assert.deepEqual(climbMap(room, 12, START).map((r) => r.id), [1, 2])
  assert.deepEqual(climbMap(room, 18, START).map((r) => r.id).sort(), [1, 2, 3])
})

test("steps are numbered from the floor, each with its rise and the age's limit", () => {
  assert.deepEqual(stepRises([42, 85], 18), [
    {number: 1, up: 42, limit: 45},
    {number: 2, up: 43, limit: 45},
  ])
  assert.deepEqual(stepRises([28.4, 55], 12).map((s) => [s.number, s.up, s.limit]), [[1, 28, 30], [2, 27, 30]])
  // A step down is not a rise.
  assert.equal(stepRises([50, 37], 24)[1].up, 0)
  assert.equal(upLine(42, 45), "step up 42 cm\n(model limit 45)")
})

test("nothing to climb: the line gives that age's reach from the floor", () => {
  for (const [age, cm] of [[12, 87], [18, 95], [24, 101], [36, 112]] as [Age, number][]) {
    assert.equal(nothingLine(age).split("\n").join(" "), `No climb found in scanned area Floor reach est. ${cm} cm`)
  }
})

// ---------------------------------------------------------------- nobody stands under or inside furniture

type Rect = [x0: number, x1: number, z0: number, z1: number]
/** How far a point is from a rectangle; 0 inside. */
const clearOf = (p: {x: number; z: number}, [x0, x1, z0, z1]: Rect) =>
  Math.hypot(Math.max(0, x0 - p.x, p.x - x1), Math.max(0, z0 - p.z, p.z - z1))
/** Where a print is drawn: left and right feet sit 4.5 cm either side of the line walked. */
const drawn = (s: {x: number; z: number; headingX: number; headingZ: number; side: number}) => ({
  x: s.x - s.headingZ * s.side * 4.5,
  z: s.z + s.headingX * s.side * 4.5,
})
function floorPrintsClear(steps: ReturnType<typeof planSteps>, ...rects: Rect[]) {
  const floor = steps.filter((s) => s.on === 0)
  assert.ok(floor.length > 0, "there are floor prints")
  for (const s of floor) {
    for (const r of rects) assert.ok(clearOf(drawn(s), r) >= 10, `print at ${drawn(s).x.toFixed(0)}, ${drawn(s).z.toFixed(0)} is ${clearOf(drawn(s), r).toFixed(1)} cm from ${r}`)
  }
}

// A low sideboard along a wall, a little out from it: the walk starts in front.
const SIDEBOARD = top(1, 37, -140, -500, 280, 60)
const BOARD: Rect = [-140, 140, -500, -440]

test("rule: the walk to an item on a sideboard never goes inside the sideboard", () => {
  for (const x of [0, 60]) {
    const item = {x, z: -481, h: 37}
    const r = findRoute([SIDEBOARD], item, 18, START)
    floorPrintsClear(planSteps(r, [SIDEBOARD], item, {x: 85, z: -345}), BOARD)
  }
})

test("rule: a floor walk goes round furniture in the way", () => {
  const block = top(1, 40, -40, 80, 80, 40)
  const item = {x: 0, z: 190, h: 60}
  floorPrintsClear(planSteps({kind: "floor", ids: []}, [block], item, {x: 0, z: 0}), [-40, 40, 80, 120])
})

test("rule: a climb starts from floor clear of the furniture, in a route and on the map", () => {
  const item = {x: 115, z: 20, h: 130}
  const seat: Rect = [100, 140, 0, 40]
  floorPrintsClear(planSteps(route(item, 18, [SEAT]), [SEAT], item, START), seat)
  floorPrintsClear(climbSteps(SEAT, null, START), seat)
})

test("rule: the map's floor paths keep out of furniture", () => {
  const block = top(1, 40, 80, -30, 40, 60)
  const tree = floorTree(START, [{x: 200, z: 0}], [block])
  floorPrintsClear(tree, [80, 120, -30, 30])
  assert.ok(tree.some((s) => Math.hypot(s.x - 200, s.z) < 0.1), "still reaches the end")
})

test("rule: no standing under a higher surface, on the floor or on furniture", () => {
  const shelf = top(1, 120, 0, 100, 60, 60)
  const item = {x: 30, z: 130, h: 60}
  // The item is 30 cm in from every side of the shelf above: nowhere to stand within reach.
  assert.equal(route(item, 36, [shelf]).kind, "none")
  assert.deepEqual(climbMap([SEAT, top(2, 120, 100, 0, 40, 40)], 36, START).map((r) => r.id), [])
})

test("rule: a surface with no clear floor beside it cannot be climbed from the floor", () => {
  const stool = top(1, 40, 100, 100, 20, 20)
  const around = [top(2, 100, 60, 60, 100, 30), top(3, 100, 60, 130, 100, 30), top(4, 100, 60, 90, 30, 40), top(5, 100, 130, 90, 30, 40)]
  assert.deepEqual(climbMap([stool], 18, START).map((r) => r.id), [1])
  assert.ok(!climbMap([stool, ...around], 18, START).some((r) => r.id === 1))
})

test("rule: the dotted reach line does not pass through furniture", () => {
  const item = {x: 120, z: 20, h: 45}
  // Standing on the floor in front of a seat, with the item on it.
  const line = reachLine({x: 80, z: 20, h: 0}, item, [SEAT])
  for (let i = 1; i < line.length; i++) {
    for (let t = 0; t <= 1; t += 0.02) {
      const at = (k: "x" | "z" | "h") => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t
      assert.ok(!(clearOf({x: at("x"), z: at("z")}, [100, 140, 0, 40]) === 0 && at("h") < 42), "through the seat")
    }
  }
  assert.deepEqual(line.at(-1), {x: 120, z: 20, h: 45})
  // In the open it stays one straight line.
  assert.equal(reachLine({x: 0, z: 0, h: 0}, {x: 20, z: 0, h: 80}, [SEAT]).length, 2)
})

test("rule: nobody stands on unseen floor behind the furniture the item is on", () => {
  // Floor seen only in front of the sideboard; the wall is just behind it.
  const floor = top(9, 0, -150, -430, 300, 140)
  const item = {x: 0, z: -481, h: 37}
  assert.deepEqual(findRoute([floor, SIDEBOARD], item, 18, START), {kind: "climb", ids: [1]})
  assert.equal(findRoute([floor, SIDEBOARD], item, 12, START).kind, "none")
})

test("rule: a slightly taller thing at one end of a sideboard does not stop a child standing at the other", () => {
  const taller = top(2, 41, -125, -490, 40, 40)
  const item = {x: 60, z: -499, h: 123}
  const room = [top(1, 36, -80, -500, 220, 50), taller]
  assert.deepEqual(findRoute(room, item, 18, START), {kind: "climb", ids: [1]})
})

test("surfaces: a removed surface that splits in two stays removed, both pieces", () => {
  const grid = new Grid()
  // A 4 x 2 patch, a one-square bridge, and a 2 x 2 patch, all at 40 cm.
  const big: [number, number][] = [0, 1, 2, 3].flatMap((x) => [[x, 0], [x, 1]] as [number, number][])
  const small: [number, number][] = [5, 6].flatMap((x) => [[x, 0], [x, 1]] as [number, number][])
  for (const [x, z] of [...big, ...small, [4, 0] as [number, number]]) grid.add(x * 10 + 5, 40, z * 10 + 5)
  const [whole] = grid.surfaces()
  grid.setMoved(whole.id, true)
  grid.surfaces()
  // The bridge's measured height drifts until it no longer joins the two.
  for (const y of [42.9, 45.5, 48]) for (let i = 0; i < 80; i++) grid.add(45, y, 5)
  const after = grid.surfaces()
  assert.equal(after.length, 2)
  assert.deepEqual(after.map((s) => s.moved), [true, true])
})

test("map: the floor tree is redrawn when an arc's start moves, whatever kind of point it is", () => {
  // A native vector keeps x and z behind getters, so JSON.stringify gives {} for it.
  class Native {
    #x: number
    #z: number
    constructor(x: number, z: number) {
      this.#x = x
      this.#z = z
    }
    get x() {
      return this.#x
    }
    get z() {
      return this.#z
    }
  }
  const start = {x: 0, z: 0}
  assert.notEqual(trunkKey(start, [new Native(100, 0)], []), trunkKey(start, [new Native(116, 0)], []))
  assert.equal(trunkKey(start, [new Native(100, 0)], []), trunkKey(start, [new Native(100.2, 0)], []))
})

/** True when every footprint but the root has one nearer the root within a stride or so. */
function joinedUp(tree: {x: number; z: number; walked: number}[]) {
  const off = (a: {x: number; z: number}, b: {x: number; z: number}) => Math.hypot(a.x - b.x, a.z - b.z)
  return tree.every((s) => s.walked === 0 || tree.some((p) => p.walked < s.walked && off(p, s) <= 25))
}

test("map: a branch still ends at a take-off that a grown outline has come within 10 cm of", () => {
  // The arc keeps the take-off it was built with; the table's outline now stops 6 cm short of it.
  const table = top(1, 40, 100, 0, 60, 60)
  const end = {x: 96, z: 30}
  const tree = floorTree({x: 0, z: 30}, [end], [table])
  assert.ok(tree.some((s) => Math.hypot(s.x - end.x, s.z - end.z) < 0.1), "a footprint at the end")
  assert.ok(joinedUp(tree))
})

test("map: a branch arrives at a take-off in a gap too narrow to plan through", () => {
  // A table and a higher counter, outlines 14 cm apart: keeping 10 cm clear of both leaves no way in.
  const left = top(1, 40, 100, -100, 60, 120)
  const right = top(2, 70, 100, 30, 60, 120)
  const end = {x: 135, z: 25}
  const tree = floorTree({x: 0, z: 25}, [end], [left, right])
  assert.ok(tree.some((s) => Math.hypot(s.x - end.x, s.z - end.z) < 0.1), "a footprint at the end")
  assert.ok(joinedUp(tree))
})
