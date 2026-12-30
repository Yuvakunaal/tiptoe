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
/** full = every square seen, when cells holds only those a child can stand on. */
export type Top = {id: number; h: number; cells: Pt[]; moved: boolean; full?: Pt[]}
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
  const p = box(a.full ? {...a, cells: a.full} : a)
  const q = box(b.full ? {...b, cells: b.full} : b)
  if (q.x0 - p.x1 > near || p.x0 - q.x1 > near || q.z0 - p.z1 > near || p.z0 - q.z1 > near) return false
  for (const c of a.full || a.cells) {
    for (const d of b.full || b.cells) {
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

/** Surfaces at the same height within the gap limit of each other, as one. */
function joined(surfaces: Top[]): Top[][] {
  let rest = surfaces.slice()
  const groups: Top[][] = []
  while (rest.length) {
    const group = [rest[0]]
    rest = rest.slice(1)
    for (let i = 0; i < group.length; i++) {
      const near = rest.filter((s) => Math.abs(s.h - group[i].h) <= HOLDS_HEIGHT && close(group[i], s))
      rest = rest.filter((s) => near.indexOf(s) < 0)
      group.push(...near)
    }
    groups.push(group)
  }
  return groups
}

function ringOf(group: Top[]): Pt[] {
  const h = CELL / 2
  const corners: Pt[] = []
  for (const s of group) {
    for (const c of s.full || s.cells) {
      for (const [dx, dz] of [[-h, -h], [-h, h], [h, -h], [h, h]]) corners.push({x: c.x + dx, z: c.z + dz})
    }
  }
  return hull(corners)
}

function raised(surfaces: Top[]): Top[] {
  return surfaces.filter((s) => !s.moved && s.h >= CLIMB_FROM)
}

/**
 * The outline of the surface the item is on, gaps in the scan included; empty for an item on a wall.
 * Pieces at the same height within the gap limit of each other count as one surface.
 */
export function outlineHolding(surfaces: Top[], item: Item): Pt[] {
  for (const group of joined(raised(surfaces).filter((s) => Math.abs(s.h - item.h) <= HOLDS_HEIGHT))) {
    const outline = ringOf(group)
    if (inside(item, outline) || group.some((s) => nearest(s, item).distance <= HOLDS_DISTANCE)) return outline
  }
  return []
}

// ---------------------------------------------------------------- nobody stands under or inside furniture

/** How far out from a raised surface's outline a child has to be to stand lower than it (cm). */
export const MARGIN = 10

/** A raised surface seen from above. */
export type Outline = {h: number; ring: Pt[]}

/**
 * Pieces joined at much the same height count as their lowest, gaps between them included. A piece
 * standing higher also counts by itself, so that it is only over the floor it really covers.
 */
export function outlines(surfaces: Top[]): Outline[] {
  return joined(raised(surfaces)).reduce((all: Outline[], group) => {
    const low = Math.min(...group.map((s) => s.h))
    const higher = group.filter((s) => s.h > low).map((s) => ({h: s.h, ring: ringOf([s])}))
    return all.concat({h: low, ring: ringOf(group)}, higher)
  }, [])
}

/** How far a point is from an outline; 0 inside it. */
export function fromOutline(p: Pt, ring: Pt[]): number {
  if (inside(p, ring)) return 0
  return ring.reduce((best, a, i) => {
    const b = ring[(i + 1) % ring.length]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
    return Math.min(best, Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z))
  }, Infinity)
}

/**
 * True where a child at height h would be under or inside a higher surface, or within the margin.
 * A route is planned with the margin; what is already drawn only has to stay out (margin 0).
 */
export function within(p: Pt, h: number, outs: Outline[], margin: number = MARGIN): boolean {
  return outs.some((o) => o.h > h + FLOOR_BAND && fromOutline(p, o.ring) <= margin)
}

const off = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z)
const between = (a: Pt, b: Pt, t: number): Pt => ({x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t})

/** Points every few cm from a to b. */
function along(a: Pt, b: Pt): Pt[] {
  const n = Math.max(1, Math.ceil(off(a, b) / 3))
  return Array.from({length: n + 1}, (_, i) => between(a, b, i / n))
}

/**
 * The top of the tallest furniture a straight reach from p to the item passes over. A surface the
 * item is under does not count: the hands go beneath it.
 */
function over(p: Pt, item: Item, outs: Outline[]): number {
  const crossed = outs.filter(
    (o) => !(o.h > item.h + FLOOR_BAND && inside(item, o.ring)) && along(p, item).some((q) => inside(q, o.ring))
  )
  return crossed.reduce((h, o) => Math.max(h, o.h), 0)
}

export type Pt3 = {x: number; z: number; h: number}

/**
 * The dotted reach from a standing point to the item: straight, unless that would pass through
 * furniture, and then up past it and across.
 */
export function reachLine(from: Pt3, item: Item, surfaces: Top[]): Pt3[] {
  const end = {x: item.x, z: item.z, h: item.h}
  const outs = outlines(surfaces).filter((o) => !(o.h > item.h + FLOOR_BAND && inside(item, o.ring)))
  const through = along(from, item).some((q) => {
    const t = off(from, q) / (off(from, item) || 1)
    const h = from.h + (item.h - from.h) * t
    return outs.some((o) => h < o.h - FLOOR_BAND && inside(q, o.ring))
  })
  if (!through) return [from, end]
  const clear = Math.max(from.h, item.h, over(from, item, outs) + FLOOR_BAND)
  return [from, {x: from.x, z: from.z, h: clear}, {x: item.x, z: item.z, h: clear}, end]
}

/** The squares of a surface a child can stand on: none that are under a higher one. */
function standing(surfaces: Top[], outs: Outline[]): Top[] {
  return raised(surfaces)
    .map((s) => ({...s, full: s.cells, cells: s.cells.filter((c) => !within(c, s.h, outs))}))
    .filter((s) => s.cells.length > 0)
}

/**
 * Where on the floor a child stands to start up onto a surface: beside it, clear of all furniture,
 * and the nearest such place to where they come from. null when there is none.
 */
export function footing(s: Top, outs: Outline[], from: Pt | null = null): Pt | null {
  // Farther out first, so that a surface still filling in does not soon reach the spot.
  for (const radius of [25, 30, 20]) {
    let best: Pt | null = null
    for (const c of s.full || s.cells) {
      for (let i = 0; i < 8; i++) {
        const p = {x: c.x + radius * Math.cos((i * Math.PI) / 4), z: c.z + radius * Math.sin((i * Math.PI) / 4)}
        if (best && from && off(p, from) >= off(best, from)) continue
        if (within(p, 0, outs) || nearest(s, p).distance > MAX_GAP) continue
        if (!from) return p
        best = p
      }
    }
    if (best) return best
  }
  return null
}

const WALK = 10

/** A way along the floor from a to b that keeps clear of furniture: corners only. null if none. */
export function floorPath(a: Pt, b: Pt, outs: Outline[], margin: number = MARGIN): Pt[] | null {
  const clear = (p: Pt, q: Pt) => along(p, q).every((k) => !within(k, 0, outs, margin))
  if (clear(a, b)) return [a, b]
  const all = [a, b].concat(...outs.map((o) => o.ring))
  const x0 = Math.min(...all.map((p) => p.x)) - 60
  const z0 = Math.min(...all.map((p) => p.z)) - 60
  const w = Math.ceil((Math.max(...all.map((p) => p.x)) + 60 - x0) / WALK) + 1
  const d = Math.ceil((Math.max(...all.map((p) => p.z)) + 60 - z0) / WALK) + 1
  const at = (i: number): Pt => ({x: x0 + (i % w) * WALK, z: z0 + Math.floor(i / w) * WALK})
  const index = (p: Pt) => Math.round((p.z - z0) / WALK) * w + Math.round((p.x - x0) / WALK)
  const first = index(a)
  const goal = index(b)
  const cost = new Map<number, number>([[first, 0]])
  const back = new Map<number, number>()
  const blocked = new Map<number, boolean>()
  const open = [{i: first, c: 0, f: off(a, b)}]
  while (open.length) {
    const here = open.pop()!
    if (here.i === goal) break
    if (here.c > cost.get(here.i)!) continue
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = (here.i % w) + dx
        const z = Math.floor(here.i / w) + dz
        if ((!dx && !dz) || x < 0 || z < 0 || x >= w || z >= d) continue
        const i = z * w + x
        if (!blocked.has(i)) blocked.set(i, within(at(i), 0, outs, margin))
        if (blocked.get(i) && i !== goal) continue
        const c = here.c + WALK * Math.hypot(dx, dz)
        if (cost.has(i) && cost.get(i)! <= c) continue
        cost.set(i, c)
        back.set(i, here.i)
        const f = c + off(at(i), b)
        // Kept with the most promising last.
        let k = open.length
        while (k > 0 && open[k - 1].f < f) k--
        open.splice(k, 0, {i, c, f})
      }
    }
  }
  if (!back.has(goal)) return null
  const points = [b]
  for (let i = back.get(goal)!; i !== first; i = back.get(i)!) points.unshift(at(i))
  points.unshift(a)
  // Cut every corner that can be seen past.
  const out = [points[0]]
  for (let i = 0; i < points.length - 1; ) {
    let j = points.length - 1
    while (j > i + 1 && !clear(points[i], points[j])) j--
    out.push(points[j])
    i = j
  }
  return out
}

/** Open floor a child can reach up from: clear of all furniture, and not under what holds the item. */
function standable(surfaces: Top[], item: Item): (p: Pt) => boolean {
  const outs = outlines(surfaces)
  // Scan holes: a gap with squares all round it is not an opening.
  const cells = raised(surfaces).reduce((all: Pt[], s) => all.concat(s.cells), [])
  // A child can't reach through a surface.
  const outline = outlineHolding(surfaces, item)
  // Behind the furniture holding an item there may be a wall, which the scan knows nothing about:
  // there a child can only stand on floor that was seen.
  const floor = surfaces
    .filter((s) => !s.moved && s.h < CLIMB_FROM)
    .reduce((all: Pt[], s) => all.concat(s.cells), [])
  const seen = (p: Pt) => !outline.length || !floor.length || floor.some((c) => toCell(p, c) <= CELL)
  return (p) => !within(p, 0, outs) && !covered(p, cells) && !inside(p, outline) && seen(p)
}

/** Where a child on the floor can stand to get at the item: open floor within 30 cm sideways. */
export function floorSpot(surfaces: Top[], item: Item, from: Pt, reach: number = Infinity): Pt | null {
  const open = standable(surfaces, item)
  const outs = outlines(surfaces)
  const facing = Math.atan2(from.z - item.z, from.x - item.x)
  for (const radius of [0, 10, STANDING_ROOM, 20, REACH_SIDE]) {
    // Try the side nearest the start first.
    for (let i = 0; i < 16; i++) {
      const turn = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8
      const p = {x: item.x + radius * Math.cos(facing + turn), z: item.z + radius * Math.sin(facing + turn)}
      const out = item.facing ? (p.x - item.x) * item.facing.x + (p.z - item.z) * item.facing.z : STANDING_ROOM
      if (out >= STANDING_ROOM && open(p) && over(p, item, outs) <= reach) return p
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
  const outs = outlines(surfaces)
  // Better not to have to reach over something taller than the item.
  const past = (p: Pt) => (over(p, item, outs) > item.h + FLOOR_BAND ? 1 : 0)
  const seen = surfaces
    .filter((s) => !s.moved && s.h < CLIMB_FROM)
    .reduce((all: Pt[], s) => all.concat(s.cells), [])
    .filter((p) => {
      const out = item.facing ? (p.x - item.x) * item.facing.x + (p.z - item.z) * item.facing.z : STANDING_ROOM
      return off(p, item) <= REACH_SIDE && out >= STANDING_ROOM && open(p)
    })
    .sort((a, b) => past(a) - past(b) || off(a, item) - off(b, item) || off(a, start) - off(b, start))
  // 1.5 squares: the square itself and the eight round it.
  const clear = seen.filter((p) => !obstacles.some((o) => off(o, p) < CELL * 1.5))
  return clear[0] || seen[0] || floorSpot(surfaces, item, from)
}

function reachesFrom(s: Top, item: Item, age: Age, outs: Outline[]): boolean {
  const high = s.h + RULES[age].reach
  if (item.h > high) return false
  return s.cells.some((c) => toCell(item, c) <= REACH_SIDE && over(c, item, outs) <= high)
}

/** from = null is the floor: then there has to be somewhere clear beside the surface to start from. */
function canClimb(from: Top | null, to: Top, age: Age, outs: Outline[]): boolean {
  if (to.h - (from ? from.h : 0) > RULES[age].maxStep) return false
  return from === null ? footing(to, outs) !== null : close(from, to)
}

function stillWorks(ids: number[], surfaces: Top[], item: Item, age: Age, outs: Outline[]): boolean {
  let prev: Top | null = null
  for (const id of ids) {
    const s = surfaces.find((c) => c.id === id)
    if (!s || !canClimb(prev, s, age, outs)) return false
    prev = s
  }
  return prev !== null && reachesFrom(prev, item, age, outs)
}

/** Fewest hops wins, then shortest. The current route is kept while it still works. */
export function findRoute(surfaces: Top[], item: Item, age: Age, start: Pt, currentIds: number[] = []): Route {
  if (item.h <= RULES[age].reach && floorSpot(surfaces, item, start, RULES[age].reach)) return {kind: "floor", ids: []}
  const outs = outlines(surfaces)
  const tops = standing(surfaces, outs)
  if (currentIds.length && stillWorks(currentIds, tops, item, age, outs)) return {kind: "climb", ids: currentIds.slice()}

  type Path = {ids: number[]; last: Top | null; at: Pt; length: number}
  let frontier: Path[] = [{ids: [], last: null, at: start, length: 0}]
  const done = new Set<number>()
  while (frontier.length) {
    // One more hop from every path, keeping the shortest way to each surface.
    const next = new Map<number, Path>()
    for (const path of frontier) {
      for (const s of tops) {
        if (done.has(s.id) || !canClimb(path.last, s, age, outs)) continue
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
    const goals = frontier.filter((p) => reachesFrom(p.last!, item, age, outs)).sort((a, b) => total(a) - total(b))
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

/** A print's left or right foot sits this far off the line walked (cm); Draw.pointFor uses the same. */
export const FOOT_OFFSET = 4.5

/** Where a print is drawn. */
export function drawnAt(s: Step): Pt {
  return {x: s.x - s.headingZ * s.side * FOOT_OFFSET, z: s.z + s.headingX * s.side * FOOT_OFFSET}
}

/** Adds the footprints from a to b. With no length, they face `towards`. */
function leg(steps: Step[], a: Pt, b: Pt, h: number, on: number, surface: Top | null, towards: Pt, outs: Outline[]): void {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len = Math.hypot(dx, dz)
  const away = Math.hypot(towards.x - a.x, towards.z - a.z) || 1
  const headingX = len > 0.01 ? dx / len : (towards.x - a.x) / away
  const headingZ = len > 0.01 ? dz / len : (towards.z - a.z) / away
  const count = Math.max(2, Math.round(len / STRIDE) + 1)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    let p = between(a, b, t)
    // Keep every print on a square that was really seen.
    if (surface) {
      const n = nearest(surface, p)
      if (n.distance > 0) p = n.cell
      const moved = inward(surface, p)
      if (!within(moved, h, outs)) p = moved
    }
    push(steps, {x: p.x, z: p.z, h, headingX, headingZ, side: steps.length % 2 === 0 ? -1 : 1, on}, outs)
  }
}

/**
 * A foot that would land under or inside furniture goes on the line walked instead, or not at all
 * (null). Also for prints already planned or drawn, as the scan grows.
 */
export function cleared(step: Step, outs: Outline[], margin: number = MARGIN): Step | null {
  if (!within(drawnAt(step), step.h, outs, margin)) return step
  const centred = {...step, side: 0}
  return within(drawnAt(centred), step.h, outs, margin) ? null : centred
}

function push(steps: Step[], step: Step, outs: Outline[]): void {
  const kept = cleared(step, outs)
  if (kept) steps.push(kept)
}

/** The footprints of a walk round furniture from a to b; only those at b when there is no way. */
function walkTo(steps: Step[], a: Pt, b: Pt, towards: Pt, outs: Outline[]): void {
  const path = floorPath(a, b, outs) || [b, b]
  if (path.length === 2) return leg(steps, path[0], path[1], 0, 0, null, towards, outs)
  const lengths = path.slice(1).map((p, i) => off(path[i], p))
  const total = lengths.reduce((n, l) => n + l, 0)
  const count = Math.max(2, Math.round(total / STRIDE) + 1)
  for (let i = 0; i < count; i++) {
    let left = (total * i) / (count - 1)
    let k = 0
    while (k < lengths.length - 1 && left > lengths[k]) left -= lengths[k++]
    const p = between(path[k], path[k + 1], lengths[k] ? Math.min(1, left / lengths[k]) : 0)
    const headingX = (path[k + 1].x - path[k].x) / (lengths[k] || 1)
    const headingZ = (path[k + 1].z - path[k].z) / (lengths[k] || 1)
    push(steps, {x: p.x, z: p.z, h: 0, headingX, headingZ, side: steps.length % 2 === 0 ? -1 : 1, on: 0}, outs)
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
  const outs = outlines(surfaces)

  if (route.kind === "floor") {
    const spot = walkEnd(surfaces, item, start, obstacles, from)
    if (spot) walkTo(steps, start, spot, item, outs)
    return steps
  }
  if (route.kind !== "climb") return steps

  const tops = standing(surfaces, outs)
  const path = route.ids.map((id) => tops.find((s) => s.id === id)!)
  if (path.some((s) => !s)) return steps
  // Floor: up to a clear place beside the first surface.
  const beside = footing(path[0], outs, start)
  if (!beside) return steps
  walkTo(steps, start, beside, item, outs)

  let prev: Pt = beside
  for (let i = 0; i < path.length; i++) {
    const s = path[i]
    const entry = nearest(s, prev).cell
    const goal = i + 1 < path.length ? nearest(path[i + 1], entry).cell : item
    const exit = nearest(s, goal).cell
    leg(steps, entry, exit, s.h, s.id, s, item, outs)
    prev = exit
  }
  return steps
}

// ---------------------------------------------------------------- climb map

/** A surface a child can get onto: how many climbs up, and where the last climb starts (0 = floor). */
export type Reached = {id: number; level: number; from: number}

/**
 * Every surface that can be climbed to from the floor, level by level. A surface keeps the way up
 * it already had (`current`) while that still works; otherwise the shortest way wins. A climb
 * already on the map stays when the scan grows over its start: it is not planned again.
 */
export function climbMap(surfaces: Top[], age: Age, start: Pt, current: Reached[] = []): Reached[] {
  const outs = outlines(surfaces)
  const open = standing(surfaces, outs)
  const drawn = raised(surfaces).filter((s) => current.some((r) => r.id === s.id) && !open.some((t) => t.id === s.id))
  const tops = open.concat(drawn.map((s) => ({...s, full: s.cells})))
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
        const id = path.top ? path.top.id : 0
        const kept = had !== undefined && had.from === id
        const keptFloor = kept && !path.top && s.h <= RULES[age].maxStep
        if (!keptFloor && !canClimb(path.top, s, age, outs)) continue
        const at = nearest(s, path.at).cell
        const length = path.length + Math.hypot(at.x - path.at.x, at.z - path.at.z)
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

/** How much floor is walked before a first climb, and on each surface. */
const APPROACH = 43
const ONTO = 16

/**
 * The footprints of one climb: a few on the level it starts from, up to the edge, then a couple on
 * the surface climbed onto. from = null is the floor, walked from the side the user is on.
 */
export function climbSteps(to: Top, from: Top | null, start: Pt, surfaces: Top[] = from ? [from, to] : [to]): Step[] {
  const outs = outlines(surfaces)
  const stand = (s: Top) => standing([s], outs)[0] || s
  const up = stand(to)
  const steps: Step[] = []
  const middle = middleOf(up)
  let edge: Pt
  if (from) {
    const low = stand(from)
    const behind = middleOf(low)
    edge = nearest(up, behind).cell
    const exit = nearest(low, edge).cell
    let dx = exit.x - behind.x
    let dz = exit.z - behind.z
    // The two surfaces can touch at the middle: then walk towards the new one's middle.
    if (Math.hypot(dx, dz) < 1) {
      dx = middle.x - behind.x
      dz = middle.z - behind.z
    }
    const length = Math.hypot(dx, dz) || 1
    const d = Math.min(ONTO, length)
    leg(steps, {x: exit.x - (dx / length) * d, z: exit.z - (dz / length) * d}, exit, from.h, from.id, low, edge, outs)
  } else {
    const beside = footing(up, outs, start)
    if (!beside) return []
    edge = nearest(up, beside).cell
    const length = off(beside, edge) || 1
    const back = (d: number): Pt => between(beside, edge, -d / length)
    let d = APPROACH
    while (d > 0 && along(back(d), beside).some((p) => within(p, 0, outs))) d -= 5
    leg(steps, back(Math.max(0, d)), beside, 0, 0, null, edge, outs)
  }
  const reach = off(edge, middle) || 1
  leg(steps, edge, between(edge, middle, Math.min(ONTO, reach) / reach), to.h, to.id, up, middle, outs)
  return steps
}

// ---------------------------------------------------------------- the map's floor paths and outlines

/** A footprint of the floor tree; `walked` = how far along the tree it is from the root (cm). */
export type TreeStep = Step & {walked: number}

/**
 * The floor paths to every first climb, as one tree from one spot: each branch leaves the paths
 * already drawn at their nearest footprint, so no stretch is drawn twice. Each end gets a footprint.
 */
export function floorTree(root: Pt, ends: Pt[], surfaces: Top[] = []): TreeStep[] {
  const outs = outlines(surfaces)
  const placed: TreeStep[] = []
  const left = ends.slice()
  // A start that falls under or inside furniture moves to the nearest clear floor.
  let base = root
  for (let r = 10; within(base, 0, outs) && r <= 200; r += 10) {
    for (let i = 0; i < 16 && within(base, 0, outs); i++) {
      const p = {x: root.x + r * Math.cos((i * Math.PI) / 8), z: root.z + r * Math.sin((i * Math.PI) / 8)}
      if (!within(p, 0, outs)) base = p
    }
  }
  let joins: {x: number; z: number; walked: number}[] = [{x: base.x, z: base.z, walked: 0}]
  const put = (x: number, z: number, hx: number, hz: number, walked: number, margin: number) => {
    const step = {x, z, h: 0, headingX: hx, headingZ: hz, side: placed.length % 2 === 0 ? -1 : 1, on: 0, walked}
    if (within(drawnAt(step), 0, outs, margin)) step.side = 0
    if (within(drawnAt(step), 0, outs, margin)) return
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
    let walked = from.walked
    let at: Pt = from
    // A climb keeps the take-off it was built with while the scanned outline round it grows, so
    // it can end up inside the margin: then the way there only has to stay out of the furniture.
    let margin = MARGIN
    let path = floorPath(from, to, outs)
    if (!path) {
      margin = 0
      path = floorPath(from, to, outs, margin)
    }
    for (const corner of (path || [to, to]).slice(1)) {
      const run = off(at, corner)
      if (run < 0.01) continue
      const hx = (corner.x - at.x) / run
      const hz = (corner.z - at.z) / run
      // The first branch starts with a footprint on the root itself.
      if (!placed.length) put(at.x, at.z, hx, hz, 0, margin)
      const count = Math.max(1, Math.round(run / STRIDE))
      for (let i = 1; i <= count; i++) {
        const d = (run * i) / count
        const x = at.x + hx * d
        const z = at.z + hz * d
        // Where a branch has only just left another, there is no room for a second footprint.
        if ((i < count || corner !== to) && placed.some((p) => off(p, {x, z}) < TREE_APART)) continue
        // The take-off itself is kept wherever it is still outside the furniture.
        put(x, z, hx, hz, walked + d, i === count && corner === to ? 0 : margin)
      }
      walked += run
      at = corner
    }
  }
  return placed
}
const TREE_APART = 11

/**
 * What the drawn floor tree depends on, to the nearest cm: it is redrawn only when this changes. The
 * points are copied field by field, as JSON.stringify of a Lens vec3 gives {}.
 */
export function trunkKey(start: Pt, ends: Pt[], surfaces: Top[]): string {
  const flat = (p: Pt) => Math.round(p.x) + "," + Math.round(p.z)
  return [[start], ends, ...outlines(surfaces).map((o) => o.ring)].map((list) => list.map(flat).join(" ")).join(";")
}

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

/** When no climb is found for an age: only what was scanned was looked at, and the reach is a preset. */
export const nothingLine = (age: Age) => `No climb found\nin scanned area\nFloor reach est. ${RULES[age].reach} cm`

export const upLine = (up: number, limit: number) => `step up ${up} cm\n(model limit ${limit})`
