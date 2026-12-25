// Route rules from devpost/design-brief.md. Pure functions, no scene access.
// Units are cm. x = right, d = distance in front of the user's start spot, h = height above the floor.
// These numbers are the brief's assumptions, not research facts.

export type Age = 18 | 24 | 36

export const RULES: Record<number, {maxStep: number; reach: number}> = {
  18: {maxStep: 45, reach: 95},
  24: {maxStep: 50, reach: 101},
  36: {maxStep: 50, reach: 112},
}

export const MAX_GAP = 30

/** A climbable top surface (or the target): an axis-aligned rectangle seen from above. */
export type Surface = {id: string; x: number; d: number; halfW: number; halfD: number; h: number}

export type Route = {
  /** Surfaces climbed, in order. The floor is implied before the first one. */
  ids: string[]
  /** True when the last surface lets the child reach the target. */
  reaches: boolean
}

export function gapBetween(a: Surface, b: Surface): number {
  const dx = Math.max(0, Math.abs(a.x - b.x) - a.halfW - b.halfW)
  const dd = Math.max(0, Math.abs(a.d - b.d) - a.halfD - b.halfD)
  return Math.sqrt(dx * dx + dd * dd)
}

function canReach(s: Surface, target: Surface, age: Age): boolean {
  return s.h + RULES[age].reach >= target.h && gapBetween(s, target) <= MAX_GAP
}

/** from = null means the floor, which touches every surface. */
function canClimb(from: Surface | null, to: Surface, age: Age): boolean {
  const fromH = from ? from.h : 0
  if (to.h - fromH > RULES[age].maxStep) return false
  return from === null || gapBetween(from, to) <= MAX_GAP
}

/** Length of the walk from the start spot, used to break ties between routes with equal hops. */
function length(start: {x: number; d: number}, path: Surface[], target: Surface): number {
  let prev = start
  let total = 0
  for (const s of path) {
    total += Math.hypot(s.x - prev.x, s.d - prev.d)
    prev = s
  }
  return total + Math.hypot(target.x - prev.x, target.d - prev.d)
}

function allPaths(surfaces: Surface[], age: Age): Surface[][] {
  const out: Surface[][] = []
  const walk = (path: Surface[]) => {
    const last = path.length ? path[path.length - 1] : null
    for (const s of surfaces) {
      // Only climb upward or sideways; a child does not go down to get higher.
      if (path.indexOf(s) >= 0 || (last && s.h < last.h) || !canClimb(last, s, age)) continue
      const next = path.concat([s])
      out.push(next)
      walk(next)
    }
  }
  walk([])
  return out
}

function stillWorks(ids: string[], surfaces: Surface[], target: Surface, age: Age): boolean {
  let prev: Surface | null = null
  for (const id of ids) {
    const s = surfaces.filter((c) => c.id === id)[0]
    if (!s || !canClimb(prev, s, age)) return false
    prev = s
  }
  return prev !== null && canReach(prev, target, age)
}

/**
 * Fewest hops wins, then shortest. The current route is kept while it still works.
 * When nothing reaches, returns the highest partial climb (reaches = false).
 */
export function findRoute(
  surfaces: Surface[],
  target: Surface,
  age: Age,
  start: {x: number; d: number},
  currentIds: string[] = []
): Route {
  if (currentIds.length && stillWorks(currentIds, surfaces, target, age)) {
    return {ids: currentIds.slice(), reaches: true}
  }
  const paths = allPaths(surfaces, age)
  const full = paths.filter((p) => canReach(p[p.length - 1], target, age))
  full.sort((a, b) => a.length - b.length || length(start, a, target) - length(start, b, target))
  if (full.length) return {ids: full[0].map((s) => s.id), reaches: true}

  const top = (p: Surface[]) => p[p.length - 1].h
  paths.sort((a, b) => top(b) - top(a) || a.length - b.length || length(start, a, target) - length(start, b, target))
  return {ids: paths.length ? paths[0].map((s) => s.id) : [], reaches: false}
}

/** on = the surface the print is on; null is the floor. */
export type Step = {x: number; d: number; h: number; headingX: number; headingD: number; side: number; on: string | null}

const STRIDE = 16
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function inset(s: Surface, p: {x: number; d: number}, margin: number) {
  const mx = Math.min(margin, s.halfW)
  const md = Math.min(margin, s.halfD)
  return {x: clamp(p.x, s.x - s.halfW + mx, s.x + s.halfW - mx), d: clamp(p.d, s.d - s.halfD + md, s.d + s.halfD - md)}
}

/** Footprint positions along the floor and across each surface of the route. */
export function planSteps(
  route: Route,
  surfaces: Surface[],
  target: Surface,
  start: {x: number; d: number}
): Step[] {
  const path = route.ids.map((id) => surfaces.filter((s) => s.id === id)[0])
  if (!path.length) return []
  const steps: Step[] = []
  const addLeg = (a: {x: number; d: number}, b: {x: number; d: number}, h: number, on: string | null) => {
    const dx = b.x - a.x
    const dd = b.d - a.d
    const len = Math.hypot(dx, dd)
    const count = Math.max(2, Math.round(len / STRIDE) + 1)
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1)
      steps.push({
        x: a.x + dx * t,
        d: a.d + dd * t,
        h: h,
        headingX: len > 0.01 ? dx / len : 0,
        headingD: len > 0.01 ? dd / len : 1,
        side: steps.length % 2 === 0 ? -1 : 1,
        on,
      })
    }
  }

  // Floor: from the start spot to just short of the first surface.
  const edge = inset(path[0], start, 0)
  const toEdge = Math.hypot(edge.x - start.x, edge.d - start.d)
  const short = toEdge > 0.01 ? Math.max(0, toEdge - 8) / toEdge : 0
  addLeg(start, {x: start.x + (edge.x - start.x) * short, d: start.d + (edge.d - start.d) * short}, 0, null)

  let prev: {x: number; d: number} = start
  for (let i = 0; i < path.length; i++) {
    const s = path[i]
    const next = i + 1 < path.length ? path[i + 1] : target
    const entry = inset(s, prev, 7)
    let exit = inset(s, next, 7)
    // Keep at least a short walk on every surface so the climb reads clearly.
    if (Math.hypot(exit.x - entry.x, exit.d - entry.d) < 12) exit = inset(s, {x: s.x, d: s.d + 8}, 7)
    addLeg(entry, exit, s.h, s.id)
    prev = exit
  }
  return steps
}

/**
 * What the Lens shows. A climb that stops short is only shown at 18 months, and only when 24 months
 * would get there, so "Now try 24 months" is never offered for a room with no route.
 */
export function planRoute(
  surfaces: Surface[],
  target: Surface,
  age: Age,
  start: {x: number; d: number},
  currentIds: string[] = []
): {route: Route; steps: Step[]} {
  const route = findRoute(surfaces, target, age, start, currentIds)
  const shown = route.reaches || (age === 18 && route.ids.length > 0 && findRoute(surfaces, target, 24, start).reaches)
  if (!shown) return {route: {ids: [], reaches: false}, steps: []}
  return {route, steps: planSteps(route, surfaces, target, start)}
}
