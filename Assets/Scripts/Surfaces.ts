// Turns World Query hits into level surfaces. Pure TypeScript: no Lens Studio imports.
// The room is kept as 10 cm squares; each square remembers every height seen in it.

export const CELL = 10
/** Heights this close (cm) are the same surface. */
export const SAME_HEIGHT = 3
/** Patches under 20 x 20 cm are ignored: at least two squares each way, four in all. */
const MIN_SIDE = 2
const MIN_CELLS = 4
/** The floor is the lowest surface at least this big (squares; 30 = 0.3 square metres). */
const FLOOR_CELLS = 30

type Level = {ix: number; iz: number; y: number; n: number; sid: number; moved: boolean; born: number}

export type Cell = {x: number; z: number}

export type Found = {
  id: number
  /** World height of the surface. */
  y: number
  cells: Cell[]
  moved: boolean
  /** True the first time this surface is reported. */
  isNew: boolean
}

export class Grid {
  private columns = new Map<string, Level[]>()
  private nextId = 1

  add(x: number, y: number, z: number, time: number = 0): void {
    const ix = Math.floor(x / CELL)
    const iz = Math.floor(z / CELL)
    const key = ix + "," + iz
    let levels = this.columns.get(key)
    if (!levels) this.columns.set(key, (levels = []))
    const level = levels.find((l) => Math.abs(l.y - y) <= SAME_HEIGHT)
    if (level) {
      // A running mean that stays able to follow small drift.
      level.n = Math.min(level.n + 1, 20)
      level.y += (y - level.y) / level.n
    } else {
      levels.push({ix, iz, y, n: 1, sid: 0, moved: false, born: time})
    }
  }

  /**
   * False while the scan near a point is still filling in: more than a few of the squares
   * within the radius (at most 2, or 3 in 100) first appeared after `since`.
   */
  settled(x: number, z: number, radius: number, since: number): boolean {
    let total = 0
    let fresh = 0
    this.columns.forEach((levels) => {
      for (const l of levels) {
        if (Math.hypot((l.ix + 0.5) * CELL - x, (l.iz + 0.5) * CELL - z) > radius) continue
        total++
        if (l.born > since) fresh++
      }
    })
    return fresh <= Math.max(2, total * 0.03)
  }

  /** Squares with anything level between two heights, however small: a chair seat, a stool. */
  raised(lowY: number, highY: number): Cell[] {
    const cells: Cell[] = []
    this.columns.forEach((levels) => {
      const l = levels.find((k) => !k.moved && k.y > lowY && k.y < highY)
      if (l) cells.push({x: (l.ix + 0.5) * CELL, z: (l.iz + 0.5) * CELL})
    })
    return cells
  }

  /** Surfaces are separated by height and connection. Lowest first. Ids stay put between calls. */
  surfaces(): Found[] {
    const seen = new Set<Level>()
    const groups: Level[][] = []
    this.columns.forEach((levels) => {
      for (const first of levels) {
        if (seen.has(first)) continue
        seen.add(first)
        const group = [first]
        for (let i = 0; i < group.length; i++) {
          const at = group[i]
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              for (const next of this.columns.get(at.ix + dx + "," + (at.iz + dz)) || []) {
                if (!seen.has(next) && Math.abs(next.y - at.y) <= SAME_HEIGHT) {
                  seen.add(next)
                  group.push(next)
                }
              }
            }
          }
        }
        groups.push(group)
      }
    })

    // Biggest first, so a merged surface keeps the id of its larger part.
    groups.sort((a, b) => b.length - a.length)
    const taken = new Set<number>()
    const found: Found[] = []
    for (const group of groups) {
      if (group.length < MIN_CELLS || !wideEnough(group)) continue
      const votes = new Map<number, number>()
      group.forEach((l) => l.sid && !taken.has(l.sid) && votes.set(l.sid, (votes.get(l.sid) || 0) + 1))
      let id = 0
      let most = 0
      votes.forEach((count, sid) => {
        if (count > most) {
          most = count
          id = sid
        }
      })
      const isNew = id === 0
      if (isNew) id = this.nextId++
      taken.add(id)
      // Every square reported before has a say, whatever id it had: a piece split off a moved-away
      // surface takes a new id and is still moved away.
      const old = group.filter((l) => l.sid)
      const moved = old.length > 0 && old.filter((l) => l.moved).length * 2 > old.length
      let sum = 0
      for (const l of group) {
        l.sid = id
        l.moved = moved
        sum += l.y
      }
      const cells = group.map((l) => ({x: (l.ix + 0.5) * CELL, z: (l.iz + 0.5) * CELL}))
      found.push({id, y: sum / group.length, cells, moved, isNew})
    }
    return found.sort((a, b) => a.y - b.y)
  }

  setMoved(id: number, moved: boolean): void {
    this.columns.forEach((levels) => levels.forEach((l) => l.sid === id && (l.moved = moved)))
  }
}

function wideEnough(group: Level[]): boolean {
  const xs = new Set(group.map((l) => l.ix))
  const zs = new Set(group.map((l) => l.iz))
  return xs.size >= MIN_SIDE && zs.size >= MIN_SIDE
}

/**
 * The surfaces found now, plus any the scan has lost for less than `seconds`: two surfaces whose
 * heights sit 3 cm apart can read as one for a moment. `memory` is kept between calls.
 */
export function keepRecent(found: Found[], memory: Map<number, {surface: Found; seen: number}>, now: number, seconds: number): Found[] {
  for (const surface of found) memory.set(surface.id, {surface, seen: now})
  const all: Found[] = []
  memory.forEach((m, id) => {
    if (now - m.seen < seconds) all.push(m.surface)
    else memory.delete(id)
  })
  return all.sort((a, b) => a.y - b.y)
}

/** The lowest large surface, or null until one has been seen. */
export function floorOf(surfaces: Found[]): Found | null {
  return surfaces.find((s) => s.cells.length >= FLOOR_CELLS) || null
}
