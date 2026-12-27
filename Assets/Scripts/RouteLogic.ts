// Route rules from devpost/design-brief.md. Pure functions, no scene access.
// Units are cm. x and z are the world floor plane, h is height above the floor.
// These numbers are the brief's assumptions, not research facts.

export type Age = 12 | 18 | 24 | 36
export const AGES: Age[] = [12, 18, 24, 36]

export const RULES: Record<number, {maxStep: number; reach: number}> = {
  12: {maxStep: 30, reach: 87},
  18: {maxStep: 45, reach: 95},
  24: {maxStep: 50, reach: 101},
  36: {maxStep: 50, reach: 112},
}

export const MAX_GAP = 30
export const REACH_SIDE = 30
/** A child facing a wall stands at least this far out from it. */
const STANDING_ROOM = 14
/** Surfaces this close to the floor's height are the floor. */
const FLOOR_BAND = 3
const CELL = 10
/** Anything lower than this above the floor counts as floor, not a climb. */
export const CLIMB_FROM = 10

export type Pt = {x: number; z: number}
export type Top = {id: number; h: number; cells: Pt[]; moved: boolean}
/** facing = the way out of the wall or side the item is on; the child cannot stand behind it. */
export type Item = {x: number; z: number; h: number; facing?: Pt}

export type Route = {
  /** floor = within reach from the floor, climb = up the listed surfaces, none = no route. */
  kind: "floor" | "climb" | "none"
  ids: number[]
}

/** Distance from a point to a square of the grid. */
function toCell(p: Pt, c: Pt): number {
  return Math.hypot(Math.max(0, Math.abs(p.x - c.x) - CELL / 2), Math.max(0, Math.abs(p.z - c.z) - CELL / 2))
}

/** The square of a surface nearest to a point. */
export function nearest(s: Top, p: Pt): {cell: Pt; distance: number} {
  let cell = s.cells[0]
  let distance = Infinity
  let centre = Infinity
  for (const c of s.cells) {
    const d = toCell(p, c)
    const m = Math.hypot(p.x - c.x, p.z - c.z)
    if (d < distance || (d === distance && m < centre)) {
      cell = c
      distance = d
      centre = m
    }
  }
  return {cell, distance}
}

/** True when some part of a is within the gap limit of some part of b, edge to edge. */
export function close(a: Top, b: Top): boolean {
  const near = MAX_GAP + CELL
  const box = (s: Top) => ({
    x0: Math.min(...s.cells.map((c) => c.x)),
    x1: Math.max(...s.cells.map((c) => c.x)),
    z0: Math.min(...s.cells.map((c) => c.z)),
    z1: Math.max(...s.cells.map((c) => c.z)),
  })
  const p = box(a)
  const q = box(b)
  if (q.x0 - p.x1 > near || p.x0 - q.x1 > near || q.z0 - p.z1 > near || p.z0 - q.z1 > near) return false
  for (const c of a.cells) {
    for (const d of b.cells) {
      const gx = Math.max(0, Math.abs(c.x - d.x) - CELL)
      const gz = Math.max(0, Math.abs(c.z - d.z) - CELL)
      if (gx * gx + gz * gz <= MAX_GAP * MAX_GAP) return true
    }
  }
  return false
}

/** How far to look on each side of a gap in the scan. */
const HOLE = 40

/** True under a square, or inside a gap with squares on all four sides: a scan hole is not an opening. */
function covered(p: Pt, cells: Pt[]): boolean {
  let sides = 0
  for (const c of cells) {
    const dx = c.x - p.x
    const dz = c.z - p.z
    if (toCell(p, c) === 0) return true
    if (Math.abs(dz) <= CELL / 2 && Math.abs(dx) <= HOLE) sides |= dx > 0 ? 1 : 2
    if (Math.abs(dx) <= CELL / 2 && Math.abs(dz) <= HOLE) sides |= dz > 0 ? 4 : 8
  }
  return sides === 15
}

/** A surface this close to the item's height, with the item on it, is the one holding it. */
const HOLDS_HEIGHT = 6
const HOLDS_DISTANCE = 8

/** Convex hull, anticlockwise in (x, z). */
function hull(points: Pt[]): Pt[] {
  const sorted = points.slice().sort((a, b) => a.x - b.x || a.z - b.z)
  const turn = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x)
  const half = (list: Pt[]) => {
    const out: Pt[] = []
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return half(sorted).concat(half(sorted.reverse()))
}

function inside(p: Pt, outline: Pt[]): boolean {
  return (
    outline.length > 2 &&
    outline.every((a, i) => {
      const b = outline[(i + 1) % outline.length]
      return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x) >= 0
    })
  )
}

/**
 * The outline of the surface the item is on, gaps in the scan included; empty for an item on a wall.
 * Pieces at the same height within the gap limit of each other count as one surface.
 */
export function outlineHolding(surfaces: Top[], item: Item): Pt[] {
  let rest = surfaces.filter((s) => !s.moved && s.h >= CLIMB_FROM && Math.abs(s.h - item.h) <= HOLDS_HEIGHT)
  while (rest.length) {
    const group = [rest[0]]
    rest = rest.slice(1)
    for (let i = 0; i < group.length; i++) {
      const near = rest.filter((s) => close(group[i], s))
      rest = rest.filter((s) => near.indexOf(s) < 0)
      group.push(...near)
    }
    const h = CELL / 2
    const corners: Pt[] = []
    for (const s of group) {
      for (const c of s.cells) {
        for (const [dx, dz] of [[-h, -h], [-h, h], [h, -h], [h, h]]) corners.push({x: c.x + dx, z: c.z + dz})
      }
    }
    const outline = hull(corners)
    if (inside(item, outline) || group.some((s) => nearest(s, item).distance <= HOLDS_DISTANCE)) return outline
  }
  return []
}

/** Open floor a child can reach up from: nothing over it, and not under the surface holding the item. */
function standable(surfaces: Top[], item: Item): (p: Pt) => boolean {
  // A surface between the floor and the item is in the way of anyone standing under it.
  const under = surfaces.filter((s) => !s.moved && s.h >= CLIMB_FROM && s.h <= item.h + FLOOR_BAND)
  const cells = under.reduce((all: Pt[], s) => all.concat(s.cells), [])
  // A child can't reach through a surface.
  const outline = outlineHolding(surfaces, item)
  return (p) => !covered(p, cells) && !inside(p, outline)
}

/** Where a child on the floor can stand to get at the item: open floor within 30 cm sideways. */
export function floorSpot(surfaces: Top[], item: Item, from: Pt): Pt | null {
  const open = standable(surfaces, item)
  const facing = Math.atan2(from.z - item.z, from.x - item.x)
  for (const radius of [0, 10, STANDING_ROOM, 20, REACH_SIDE]) {
    // Try the side nearest the start first.
    for (let i = 0; i < 16; i++) {
      const turn = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8
      const p = {x: item.x + radius * Math.cos(facing + turn), z: item.z + radius * Math.sin(facing + turn)}
      const out = item.facing ? (p.x - item.x) * item.facing.x + (p.z - item.z) * item.facing.z : STANDING_ROOM
      if (out >= STANDING_ROOM && open(p)) return p
    }
  }
  return null
}

/**
 * Where a walk along the floor ends: the floor square seen by the scan that is nearest the item,
 * keeping a square away from anything raised. Falls back to floorSpot when none was seen, looking
 * from where the answer was worked out (`from`), so that a floor answer always has a walk.
 */
export function walkEnd(surfaces: Top[], item: Item, start: Pt, obstacles: Pt[] = [], from: Pt = start): Pt | null {
  const open = standable(surfaces, item)
  const off = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z)
  const seen = surfaces
    .filter((s) => !s.moved && s.h < CLIMB_FROM)
    .reduce((all: Pt[], s) => all.concat(s.cells), [])
    .filter((p) => {
      const out = item.facing ? (p.x - item.x) * item.facing.x + (p.z - item.z) * item.facing.z : STANDING_ROOM
      return off(p, item) <= REACH_SIDE && out >= STANDING_ROOM && open(p)
    })
    .sort((a, b) => off(a, item) - off(b, item) || off(a, start) - off(b, start))
  // 1.5 squares: the square itself and the eight round it.
  const clear = seen.filter((p) => !obstacles.some((o) => off(o, p) < CELL * 1.5))
  return clear[0] || seen[0] || floorSpot(surfaces, item, from)
}

function reachesFrom(s: Top, item: Item, age: Age): boolean {
  return item.h <= s.h + RULES[age].reach && nearest(s, item).distance <= REACH_SIDE
}

function climbable(surfaces: Top[]): Top[] {
  return surfaces.filter((s) => !s.moved && s.h >= CLIMB_FROM)
}

/** from = null is the floor, which touches every surface. */
function canClimb(from: Top | null, to: Top, age: Age): boolean {
  if (to.h - (from ? from.h : 0) > RULES[age].maxStep) return false
  return from === null || close(from, to)
}

function stillWorks(ids: number[], surfaces: Top[], item: Item, age: Age): boolean {
  let prev: Top | null = null
  for (const id of ids) {
    const s = surfaces.find((c) => c.id === id)
    if (!s || !canClimb(prev, s, age)) return false
    prev = s
  }
  return prev !== null && reachesFrom(prev, item, age)
}

/** Fewest hops wins, then shortest. The current route is kept while it still works. */
export function findRoute(surfaces: Top[], item: Item, age: Age, start: Pt, currentIds: number[] = []): Route {
  if (item.h <= RULES[age].reach && floorSpot(surfaces, item, start)) return {kind: "floor", ids: []}
  const tops = climbable(surfaces)
  if (currentIds.length && stillWorks(currentIds, tops, item, age)) return {kind: "climb", ids: currentIds.slice()}

  type Path = {ids: number[]; last: Top | null; at: Pt; length: number}
  let frontier: Path[] = [{ids: [], last: null, at: start, length: 0}]
  const done = new Set<number>()
  while (frontier.length) {
    // One more hop from every path, keeping the shortest way to each surface.
    const next = new Map<number, Path>()
    for (const path of frontier) {
      for (const s of tops) {
        if (done.has(s.id) || !canClimb(path.last, s, age)) continue
        const at = nearest(s, path.at).cell
        const length = path.length + Math.hypot(at.x - path.at.x, at.z - path.at.z)
        const best = next.get(s.id)
        if (!best || length < best.length) next.set(s.id, {ids: path.ids.concat([s.id]), last: s, at, length})
      }
    }
    frontier = []
    next.forEach((p) => {
      done.add(p.last!.id)
      frontier.push(p)
    })
    const total = (p: Path) => p.length + Math.hypot(item.x - p.at.x, item.z - p.at.z)
    const goals = frontier.filter((p) => reachesFrom(p.last!, item, age)).sort((a, b) => total(a) - total(b))
    if (goals.length) return {kind: "climb", ids: goals[0].ids}
  }
  return {kind: "none", ids: []}
}

/** on = id of the surface the print is on; 0 is the floor. */
export type Step = {x: number; z: number; h: number; headingX: number; headingZ: number; side: number; on: number}

/** Where a child gets a hand on a surface when climbing onto it from a point, and which way they face. */
export function climbEdge(s: Top, from: Pt): {x: number; z: number; headingX: number; headingZ: number} {
  const entry = nearest(s, from).cell
  const dx = entry.x - from.x
  const dz = entry.z - from.z
  const length = Math.hypot(dx, dz)
  const headingX = length > 0.01 ? dx / length : 0
  const headingZ = length > 0.01 ? dz / length : -1
  // Walk back towards the child to the last point still on the surface, then a little way in.
  let back = 0
  while (back < 200 && nearest(s, {x: entry.x - headingX * (back + 1), z: entry.z - headingZ * (back + 1)}).distance === 0) {
    back++
  }
  const inset = Math.min(back, 5)
  const at = back - inset
  return {x: entry.x - headingX * at, z: entry.z - headingZ * at, headingX, headingZ}
}

const STRIDE = 16
/** Scanned squares overhang a surface's real edge: things drawn on it are moved in this far (cm). */
const INWARD = 5

/** A point on a surface, moved a little towards its middle. */
export function inward(s: Top, p: Pt): Pt {
  const x = s.cells.reduce((n, c) => n + c.x, 0) / s.cells.length
  const z = s.cells.reduce((n, c) => n + c.z, 0) / s.cells.length
  const length = Math.hypot(x - p.x, z - p.z)
  const t = length > 0 ? Math.min(INWARD, length) / length : 0
  return {x: p.x + (x - p.x) * t, z: p.z + (z - p.z) * t}
}

/** Adds the footprints from a to b. With no length, they face `towards`. */
function leg(steps: Step[], a: Pt, b: Pt, h: number, on: number, surface: Top | null, towards: Pt): void {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len = Math.hypot(dx, dz)
  const away = Math.hypot(towards.x - a.x, towards.z - a.z) || 1
  const headingX = len > 0.01 ? dx / len : (towards.x - a.x) / away
  const headingZ = len > 0.01 ? dz / len : (towards.z - a.z) / away
  const count = Math.max(2, Math.round(len / STRIDE) + 1)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    let p = {x: a.x + dx * t, z: a.z + dz * t}
    // Keep every print on a square that was really seen.
    if (surface) {
      const n = nearest(surface, p)
      if (n.distance > 0) p = n.cell
      p = inward(surface, p)
    }
    steps.push({x: p.x, z: p.z, h, headingX, headingZ, side: steps.length % 2 === 0 ? -1 : 1, on})
  }
}

/** Footprint positions along the floor and across each surface of the route. */
export function planSteps(
  route: Route,
  surfaces: Top[],
  item: Item,
  start: Pt,
  obstacles: Pt[] = [],
  from: Pt = start
): Step[] {
  const steps: Step[] = []
  const addLeg = (a: Pt, b: Pt, h: number, on: number, surface: Top | null) => leg(steps, a, b, h, on, surface, item)

  if (route.kind === "floor") {
    const spot = walkEnd(surfaces, item, start, obstacles, from)
    if (spot) addLeg(start, spot, 0, 0, null)
    return steps
  }
  if (route.kind !== "climb") return steps

  const path = route.ids.map((id) => surfaces.find((s) => s.id === id)!)
  // Floor: up to just short of the first surface.
  const edge = nearest(path[0], start).cell
  const toEdge = Math.hypot(edge.x - start.x, edge.z - start.z)
  const short = toEdge > 0.01 ? Math.max(0, toEdge - 12) / toEdge : 0
  addLeg(start, {x: start.x + (edge.x - start.x) * short, z: start.z + (edge.z - start.z) * short}, 0, 0, null)

  let prev: Pt = start
  for (let i = 0; i < path.length; i++) {
    const s = path[i]
    const entry = nearest(s, prev).cell
    const goal = i + 1 < path.length ? nearest(path[i + 1], entry).cell : item
    const exit = nearest(s, goal).cell
    addLeg(entry, exit, s.h, s.id, s)
    prev = exit
  }
  return steps
}

// ---------------------------------------------------------------- climb map

/** A surface a child can get onto: how many climbs up, and where the last climb starts (0 = floor). */
export type Reached = {id: number; level: number; from: number}

/**
 * Every surface that can be climbed to from the floor, level by level. A surface keeps the way up
 * it already had (`current`) while that still works; otherwise the shortest way wins.
 */
export function climbMap(surfaces: Top[], age: Age, start: Pt, current: Reached[] = []): Reached[] {
  const tops = climbable(surfaces)
  type Path = {top: Top | null; at: Pt; length: number}
  let frontier: Path[] = [{top: null, at: start, length: 0}]
  const done = new Set<number>()
  const map: Reached[] = []
  for (let level = 1; frontier.length; level++) {
    const next: Path[] = []
    for (const s of tops) {
      if (done.has(s.id)) continue
      const had = current.find((r) => r.id === s.id)
      let best: Path | null = null
      let from = 0
      for (const path of frontier) {
        if (!canClimb(path.top, s, age)) continue
        const at = nearest(s, path.at).cell
        const length = path.length + Math.hypot(at.x - path.at.x, at.z - path.at.z)
        const id = path.top ? path.top.id : 0
        const kept = had !== undefined && had.from === id
        if (kept || !best || length < best.length) {
          best = {top: s, at, length}
          from = id
        }
        if (kept) break
      }
      if (!best) continue
      next.push(best)
      map.push({id: s.id, level, from})
    }
    next.forEach((p) => done.add(p.top!.id))
    frontier = next
  }
  return map
}

/** The square nearest the middle of a surface, a little in from the edge. */
export function middleOf(s: Top): Pt {
  const x = s.cells.reduce((n, c) => n + c.x, 0) / s.cells.length
  const z = s.cells.reduce((n, c) => n + c.z, 0) / s.cells.length
  return nearest(s, {x, z}).cell
}

/** How much floor is walked before a first climb, how far short of the edge, and on each surface. */
const APPROACH = 55
const SHORT = 12
const ONTO = 16

/**
 * The footprints of one climb: a few on the level it starts from, up to the edge, then a couple on
 * the surface climbed onto. from = null is the floor, walked from the side the user is on.
 */
export function climbSteps(to: Top, from: Top | null, start: Pt): Step[] {
  const behind = from ? middleOf(from) : start
  const edge = nearest(to, behind).cell
  const exit = from ? nearest(from, edge).cell : edge
  let dx = exit.x - behind.x
  let dz = exit.z - behind.z
  // The two surfaces can touch at the middle: then walk towards the new one's middle.
  if (Math.hypot(dx, dz) < 1) {
    dx = middleOf(to).x - behind.x
    dz = middleOf(to).z - behind.z
  }
  const length = Math.hypot(dx, dz) || 1
  const ux = dx / length
  const uz = dz / length
  const back = (d: number): Pt => ({x: exit.x - ux * d, z: exit.z - uz * d})
  const steps: Step[] = []
  const middle = middleOf(to)
  if (from) leg(steps, back(Math.min(ONTO, length)), exit, from.h, from.id, from, edge)
  else leg(steps, back(APPROACH), back(SHORT), 0, 0, null, edge)
  const reach = Math.hypot(middle.x - edge.x, middle.z - edge.z) || 1
  const t = Math.min(ONTO, reach) / reach
  leg(steps, edge, {x: edge.x + (middle.x - edge.x) * t, z: edge.z + (middle.z - edge.z) * t}, to.h, to.id, to, middle)
  return steps
}

// ---------------------------------------------------------------- the map's floor paths and outlines

/** A footprint of the floor tree; `walked` = how far along the tree it is from the root (cm). */
export type TreeStep = Step & {walked: number}

/**
 * The floor paths to every first climb, as one tree from one spot: each branch leaves the paths
 * already drawn at their nearest footprint, so no stretch is drawn twice. Each end gets a footprint.
 */
export function floorTree(root: Pt, ends: Pt[]): TreeStep[] {
  const off = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z)
  const placed: TreeStep[] = []
  const left = ends.slice()
  let joins: {x: number; z: number; walked: number}[] = [{x: root.x, z: root.z, walked: 0}]
  const put = (x: number, z: number, hx: number, hz: number, walked: number) => {
    const step = {x, z, h: 0, headingX: hx, headingZ: hz, side: placed.length % 2 === 0 ? -1 : 1, on: 0, walked}
    placed.push(step)
    joins.push(step)
  }
  while (left.length) {
    let end = 0
    let from = joins[0]
    let length = Infinity
    left.forEach((p, i) => {
      for (const j of joins) {
        if (off(p, j) < length) {
          length = off(p, j)
          end = i
          from = j
        }
      }
    })
    const to = left.splice(end, 1)[0]
    // Two climbs that start at the same spot share its footprint.
    if (length < (placed.length ? 3 : 0.01)) continue
    const hx = (to.x - from.x) / length
    const hz = (to.z - from.z) / length
    // The first branch starts with a footprint on the root itself.
    if (!placed.length) put(from.x, from.z, hx, hz, 0)
    const count = Math.max(1, Math.round(length / STRIDE))
    for (let i = 1; i <= count; i++) {
      const d = (length * i) / count
      const x = from.x + hx * d
      const z = from.z + hz * d
      // Where a branch has only just left another, there is no room for a second footprint.
      if (i < count && placed.some((p) => off(p, {x, z}) < TREE_APART)) continue
      put(x, z, hx, hz, from.walked + d)
    }
  }
  return placed
}
const TREE_APART = 11

/** How far in from the edge of its squares an outline runs, and how much each corner is rounded. */
const OUTLINE_HALF = 3
const ROUNDING = 2

/** One smooth outline round a surface: the hull of its squares with the corners rounded off. */
export function smoothOutline(cells: Pt[]): Pt[] {
  const corners: Pt[] = []
  for (const c of cells) {
    for (const dx of [-OUTLINE_HALF, OUTLINE_HALF]) {
      for (const dz of [-OUTLINE_HALF, OUTLINE_HALF]) corners.push({x: c.x + dx, z: c.z + dz})
    }
  }
  let ring = hull(corners)
  for (let pass = 0; pass < ROUNDING; pass++) {
    const next: Pt[] = []
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      // Cut each corner a fixed way back, so long sides stay straight.
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      const t = Math.min(0.25, 7 / (length || 1))
      next.push({x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t})
      next.push({x: b.x - (b.x - a.x) * t, z: b.z - (b.z - a.z) * t})
    })
    ring = next
  }
  return ring
}

export type Rise = {number: number; up: number; limit: number}

/** Each climb of a route from the floor, given the surfaces' heights in order: number, rise and limit. */
export function stepRises(heights: number[], age: Age): Rise[] {
  return heights.map((h, i) => ({number: i + 1, up: Math.round(Math.max(0, h - (i ? heights[i - 1] : 0))), limit: RULES[age].maxStep}))
}

/** When an age has nothing to climb: what can still be reached without climbing. */
export const nothingLine = (age: Age) => `Nothing to climb.\nHands still reach\n${RULES[age].reach} cm from the floor`

export const upLine = (up: number, limit: number) => `up ${up} cm (limit ${limit})`
