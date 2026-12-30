// Draws the climb map: a tree of footprints along the floor from one spot, then for every surface a
// child can get onto, an arc and hands up to it and an outline tinted by level.
import {Age, RULES, Reached, Step, Top, climbSteps, floorTree, inward, middleOf, outlines, within, drawnAt, smoothOutline, stepRises, upLine, trunkKey} from "./RouteLogic"
import * as Draw from "./Draw"
import * as Shapes from "./Shapes"

/** Level 1, level 2, level 3 and up. */
export const LEVEL_COLORS = [new vec4(0.45, 1.0, 0.9, 1), new vec4(1.0, 0.85, 0.35, 1), new vec4(1.0, 0.55, 0.7, 1)]
export const reachLine = (cm: number) => `est. reach ${cm} cm`

/** Seconds: a level starts this long after the one below it. All three are drawn inside 2 s. */
const LEVEL_GAP = 0.7
/** The top level goes on animating this long. */
const LAST_ANIMATES = 2.5
const PRINT_GAP = 0.06
/** The arc, then the tint. */
const ARC_AFTER = 0.2
const DONE_AFTER = 0.4
const FADE = 0.4
/** Another surface takes the label once it is this much nearer the middle of the view (degrees). */
const LABEL_HOLD = 4
/** No label when even the nearest surface is this far from the middle of the view (degrees). */
const LABEL_VIEW = 22
const LABEL_SIZE = 96
/** Half the label's width and height at the scale of 1 it has up to 130 cm away. */
export const LABEL_HALF_WIDTH = 14.5
export const LABEL_HALF_HEIGHT = 3.9
/** A footprint this close to one already on the same surface is not drawn again (cm). */
const APART = 11
const RIM = 2.4

type Print = {obj: SceneObject; step: Step}

export type Node = {
  id: number
  level: number
  from: number
  start: number
  animUntil: number
  root: SceneObject
  prints: Print[]
  climb: Draw.Climb
  tint: SceneObject
  tintKey: string
  /** How far up the child's hands reach from this surface, at the age drawn. */
  height: number
  label: Text
  /** The middle of the surface: what the label stands over. */
  foot: vec3
  printMaterial: Material
  tintMaterial: Material
  rimMaterial: Material
  dimmed: boolean
  /** Settled, and brought back up because it is the surface being looked at. */
  focused: boolean
  /** The arc's two ends and the heights they were drawn at (cm above the floor). */
  takeOff: Step
  landing: Step
}

type TreePrint = {obj: SceneObject; from: number; walked: number}

export class MapView {
  private nodes = new Map<number, Node>()
  private fading: {node: Node; start: number}[] = []
  readonly root: SceneObject
  private meshes: {[side: number]: RenderMesh} = {}
  private labelled: Node | null = null
  private trunkRoot: SceneObject
  private trunk = new Map<string, TreePrint>()
  private trunkMaterial: Material

  constructor(
    parent: SceneObject,
    private flat: Material,
    private onStep: (obj: SceneObject, step: Step, at: vec3) => void,
    private onTap: (at: vec3) => void,
    /** Where a surface's label goes: beside the badge of its climb. */
    private labelSpot: (node: Node) => vec3
  ) {
    this.root = Shapes.child(parent, "ClimbMap")
    this.trunkRoot = Shapes.child(this.root, "Trunk")
    this.trunkMaterial = Shapes.flatMaterial(this.flat, Draw.tint(Draw.TEAL, 0.5))
  }

  /** The floor footprints: one tree from one spot. */
  trunkPrints(): SceneObject[] {
    const all: SceneObject[] = []
    this.trunk.forEach((p) => all.push(p.obj))
    return all
  }

  get size(): number {
    return this.nodes.size
  }

  list(): Node[] {
    const all: Node[] = []
    this.nodes.forEach((n) => all.push(n))
    return all.sort((a, b) => a.level - b.level)
  }

  reached(): Reached[] {
    return this.list().map((n) => ({id: n.id, level: n.level, from: n.from}))
  }

  clear(now: number): void {
    this.nodes.forEach((node) => this.remove(node, now))
    this.trunk.forEach((p) => p.obj.destroy())
    this.trunk.clear()
    this.trunkSeen = ""
  }

  private remove(node: Node, now: number): void {
    this.nodes.delete(node.id)
    for (const p of node.prints) {
      p.obj.children.forEach((c) => c.name === "StepTarget" && (c.enabled = false))
    }
    node.label.getSceneObject().enabled = false
    this.fading.push({node, start: now})
  }

  /**
   * Brings the drawing up to date. A node already drawn stays as it is unless its way up changed or
   * the scan has grown over it, and then only goes once there is a new one to put in its place.
   */
  update(map: Reached[], tops: Top[], floorY: number, age: Age, start: {x: number; z: number}, time: number, eye: vec3): void {
    const outs = outlines(tops)
    const inside = (s: Step) => within(drawnAt(s), s.h, outs, 0)
    this.nodes.forEach((node) => {
      if (!map.some((m) => m.id === node.id)) this.remove(node, time)
    })
    const surfaceOf = (id: number) => tops.find((s) => s.id === id)!
    const highest = map.reduce((n, r) => Math.max(n, r.level), 0)
    // Lowest level first, so that each knows when the one below it starts.
    for (const r of map) {
      const surface = surfaceOf(r.id)
      const old = this.nodes.get(r.id)
      const changed = old !== undefined && (old.level !== r.level || old.from !== r.from)
      const grown = old !== undefined && (inside(old.takeOff) || old.prints.some((p) => inside(p.step)))
      const from = r.from ? surfaceOf(r.from) : null
      // No climb is drawn from a surface that is not on the map yet: it comes once the one below has.
      if (!old && r.from && !this.nodes.has(r.from)) continue
      let steps: Step[] = []
      // A surface held on the map while the scan lost it may have nowhere left to start from.
      if (!old || changed || grown) steps = climbSteps(surface, from, start, tops)
      if (steps.findIndex((s) => s.on === surface.id) < 1) {
        if (!old) continue
        this.settle(old, surface, old.from ? surfaceOf(old.from) : null, floorY, eye)
        this.shapeTint(old, surface, floorY)
        this.write(old, surface, age)
        continue
      }
      if (old) this.remove(old, time)
      const below = this.nodes.get(r.from)
      // Redrawn because the scan has grown over it: in place at once, not animated again.
      const at = old && !changed ? old.start : Math.max(time, below ? below.start + LEVEL_GAP : time + (r.level - 1) * LEVEL_GAP)
      const node = this.build(r, surface, from, steps, floorY, age, eye, at)
      node.animUntil = at + (r.level === highest ? LAST_ANIMATES : LEVEL_GAP)
      this.write(node, surface, age)
      this.nodes.set(r.id, node)
    }
    this.growTrunk(floorY, start, time, tops)
  }

  /** The label's three lines: how far up the last climb is, and how high hands reach from there. */
  private write(node: Node, surface: Top, age: Age): void {
    const rise = stepRises([node.takeOff.h, node.landing.h], age)[1]
    const text = upLine(rise.up, rise.limit) + "\n" + reachLine(Math.round(surface.h + node.height))
    if (node.label.text !== text) node.label.text = text
  }

  private trunkSeen = ""

  /** Redraws the floor tree where it changed. */
  private growTrunk(floorY: number, start: {x: number; z: number}, time: number, tops: Top[]): void {
    // Each branch ends where its arc starts. The arc stays as built while its surface fills in,
    // so the end is taken from the arc and not from the surface's shape now.
    const ends: {x: number; z: number}[] = []
    this.nodes.forEach((node) => {
      if (node.level !== 1) return
      const at = node.climb.path(0)
      ends.push({x: at.x, z: at.z})
    })
    // Finding ways round furniture is not free: only when an end or an outline moves.
    const seen = trunkKey(start, ends, tops)
    if (seen === this.trunkSeen) return
    this.trunkSeen = seen
    const wanted = new Set<string>()
    for (const step of floorTree(start, ends, tops)) {
      const key = [step.x, step.z, step.headingX * 10, step.headingZ * 10].map((n) => Math.round(n / 3)).concat(step.side).join()
      wanted.add(key)
      if (this.trunk.has(key)) continue
      const obj = Shapes.child(this.trunkRoot, "TreePrint")
      Shapes.addVisual(Shapes.child(obj, "Foot"), this.footprint(step.side), this.trunkMaterial, 7)
      obj.getTransform().setWorldPosition(Draw.pointFor(step, floorY))
      obj.getTransform().setWorldRotation(Draw.yawFor(step.headingX, step.headingZ))
      obj.enabled = false
      // Outwards from the root, all within a second.
      this.trunk.set(key, {obj, from: time, walked: step.walked})
    }
    this.trunk.forEach((p, key) => {
      if (wanted.has(key)) return
      p.obj.destroy()
      this.trunk.delete(key)
    })
  }

  private footprint(side: number): RenderMesh {
    return this.meshes[side] || (this.meshes[side] = Shapes.polyMesh(Shapes.footprintPolys(side)))
  }

  /** Everything the age control and heading must keep clear of: footprints, arcs and labels. */
  marks(eye: vec3): {at: vec3; radius: number}[] {
    const marks: {at: vec3; radius: number}[] = []
    const print = (obj: SceneObject) => marks.push({at: obj.getTransform().getWorldPosition(), radius: 7})
    this.trunk.forEach((p) => print(p.obj))
    this.nodes.forEach((node) => {
      node.prints.forEach((p) => print(p.obj))
      for (let k = 0; k <= 24; k++) marks.push({at: node.climb.path(k / 24), radius: 2})
      // Every place a label can be, so that looking around never puts one behind the control.
      const at = this.labelSpot(node)
      const scale = this.labelScale(eye, at)
      const right = vec3.up().cross(eye.sub(at).normalize()).normalize()
      for (let k = -2; k <= 2; k++) {
        marks.push({at: at.add(right.uniformScale((k * LABEL_HALF_WIDTH * scale) / 2)), radius: LABEL_HALF_HEIGHT * scale})
      }
    })
    return marks
  }

  /** The surface whose label is on show. */
  get looked(): Node | null {
    return this.labelled
  }

  private labelScale(eye: vec3, at: vec3): number {
    return Math.max(1, eye.distance(at) / 130)
  }

  private build(
    r: Reached,
    surface: Top,
    from: Top | null,
    steps: Step[],
    floorY: number,
    age: Age,
    eye: vec3,
    at: number
  ): Node {
    const color = LEVEL_COLORS[Math.min(r.level, LEVEL_COLORS.length) - 1]
    const root = Shapes.child(this.root, "Node" + r.id)
    const printMaterial = Shapes.flatMaterial(this.flat, Draw.tint(Draw.TEAL, 0.95))
    const tintMaterial = Shapes.flatMaterial(this.flat, Draw.tint(color, 0.32))
    const rimMaterial = Shapes.flatMaterial(this.flat, Draw.tint(color, 0.9))

    const first = steps.findIndex((s) => s.on === surface.id)
    // Footprints already on the surface below are not drawn a second time.
    const there: vec3[] = []
    this.nodes.forEach((n) => (n.id === r.from || n.from === r.from) && n.prints.forEach((p) => p.step.on === r.from && there.push(p.obj.getTransform().getWorldPosition())))
    // The floor is the tree's: only footprints on surfaces belong to a node.
    const prints: Print[] = []
    for (const step of steps) {
      if (!step.on) continue
      const position = Draw.pointFor(step, floorY)
      if (step.on === r.from && there.some((p) => p.distance(position) < APART)) continue
      const obj = Shapes.child(root, "MapPrint")
      Shapes.addVisual(Shapes.child(obj, "Foot"), this.footprint(step.side), printMaterial, 7)
      obj.getTransform().setWorldPosition(position)
      obj.getTransform().setWorldRotation(Draw.yawFor(step.headingX, step.headingZ))
      obj.enabled = false
      this.onStep(obj, step, position)
      prints.push({obj, step})
    }

    // A first climb starts where its branch of the tree ends.
    const takeOff = from ? steps[first - 1] : {...steps[first - 1], side: 0}
    const landing = steps[first]
    const climb = this.arc(root, takeOff, landing, surface, floorY, eye)
    climb.obj.enabled = false

    const tint = Shapes.child(root, "Tint")
    tint.createComponent("Component.RenderMeshVisual")
    Shapes.child(tint, "Rim").createComponent("Component.RenderMeshVisual")
    tint.enabled = false

    const middle = inward(surface, middleOf(surface))
    const height = RULES[age].reach
    const foot = new vec3(middle.x, floorY + surface.h + 1, middle.z)

    const label = Shapes.label(root, "ReachLabel", "", LABEL_SIZE, vec3.zero())
    // Arcs and outlines of surfaces behind it would otherwise run through the words.
    label.renderOrder = 33
    Shapes.plate(label)
    label.getSceneObject().enabled = false

    const node: Node = {
      id: r.id,
      level: r.level,
      from: r.from,
      start: at,
      animUntil: 0,
      root,
      prints,
      climb,
      tint,
      tintKey: "",
      height,
      label,
      foot,
      printMaterial,
      tintMaterial,
      rimMaterial,
      dimmed: false,
      focused: false,
      takeOff,
      landing,
    }
    this.shapeTint(node, surface, floorY)
    return node
  }

  private arc(root: SceneObject, takeOff: Step, landing: Step, surface: Top, floorY: number, eye: vec3): Draw.Climb {
    const climb = Draw.buildClimb(root, "MapClimb", this.flat, takeOff, landing, surface, floorY, eye)
    // Many edges are in view at once on the map: the hands are drawn smaller than in the check.
    climb.obj.children.forEach((c) => c.name === "ClimbHand" && c.getTransform().setLocalScale(vec3.one().uniformScale(0.7)))
    return climb
  }

  /**
   * A surface's measured height settles as the scan fills in. An arc and footprints drawn at the old
   * height are moved to the new one, or the arc would stand too high over the surface.
   */
  private settle(node: Node, surface: Top, from: Top | null, floorY: number, eye: vec3): void {
    const off = Math.max(Math.abs(surface.h - node.landing.h), from ? Math.abs(from.h - node.takeOff.h) : 0)
    if (off < 1) return
    node.landing = {...node.landing, h: surface.h}
    if (from) node.takeOff = {...node.takeOff, h: from.h}
    for (const p of node.prints) {
      p.step = {...p.step, h: p.step.on === node.id ? surface.h : from ? from.h : p.step.h}
      p.obj.getTransform().setWorldPosition(Draw.pointFor(p.step, floorY))
    }
    const shown = node.climb.obj.enabled
    const born = node.climb.born
    node.climb.obj.destroy()
    node.climb = this.arc(node.root, node.takeOff, node.landing, surface, floorY, eye)
    node.climb.obj.enabled = shown
    node.climb.born = born
    if (node.dimmed) this.strength(node, node.focused)
  }

  private shapeTint(node: Node, surface: Top, floorY: number): void {
    const key = surface.cells.length + ":" + Math.round(surface.h)
    if (key === node.tintKey) return
    node.tintKey = key
    // The measured height settles as the scan fills in.
    node.foot.y = floorY + surface.h + 1
    const outline = Shapes.outline(smoothOutline(surface.cells), floorY + surface.h + 0.4, RIM)
    const show = (obj: SceneObject, polys: Shapes.Poly[], material: Material, order: number) => {
      const visual = obj.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      visual.mesh = Shapes.polyMesh(polys)
      visual.mainMaterial = material
      visual.renderOrder = order
    }
    show(node.tint, outline.fill, node.tintMaterial, 2)
    show(node.tint.getChild(0), outline.rim, node.rimMaterial, 3)
  }

  tick(time: number, eye: vec3, forward: vec3): void {
    for (const node of this.list()) {
      const age = time - node.start
      node.prints.forEach((p, i) => {
        if (!p.obj.enabled && age >= i * PRINT_GAP) {
          p.obj.enabled = true
          if (i === 0) this.onTap(p.obj.getTransform().getWorldPosition())
        }
      })
      if (age >= ARC_AFTER) {
        node.climb.obj.enabled = true
        if (node.climb.born < 0) node.climb.born = time
        Draw.growArc(node.climb, time)
      }
      if (age < DONE_AFTER) continue
      node.tint.enabled = true
      if (time < node.animUntil) Draw.moveDots(node.climb, eye, time)
      else if (!node.dimmed) this.dim(node)
    }
    // Outwards from the root, all within a second.
    this.trunk.forEach((p) => {
      if (!p.obj.enabled && time - p.from >= Math.min(0.8, p.walked / 600)) p.obj.enabled = true
    })
    this.placeLabel(eye, forward)
    for (const node of this.list()) {
      if (node.dimmed && node.focused !== (node === this.labelled)) this.strength(node, node === this.labelled)
    }
    this.fade(time)
  }

  /** One label at a time: for the reached surface nearest the middle of the view. */
  private placeLabel(eye: vec3, forward: vec3): void {
    const off = (n: Node) => Math.acos(MathUtils.clamp(n.foot.sub(eye).normalize().dot(forward), -1, 1)) * MathUtils.RadToDeg
    let best: Node | null = null
    for (const n of this.list()) {
      if (n.tint.enabled && (!best || off(n) < off(best))) best = n
    }
    let current = this.labelled && this.nodes.get(this.labelled.id) === this.labelled && this.labelled.tint.enabled ? this.labelled : null
    // It stays while the user looks there.
    if (best && (!current || off(current) > off(best) + LABEL_HOLD)) current = best
    if (current && off(current) > LABEL_VIEW) current = null
    if (this.labelled && this.labelled !== current) this.labelled.label.getSceneObject().enabled = false
    this.labelled = current
    if (!current) return
    const obj = current.label.getSceneObject()
    const at = this.labelSpot(current)
    obj.getTransform().setWorldPosition(at)
    obj.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    obj.getTransform().setWorldScale(vec3.one().uniformScale(this.labelScale(eye, at)))
    obj.enabled = true
  }

  /** An earlier level settles: fainter, no moving dots. */
  private dim(node: Node): void {
    node.dimmed = true
    node.climb.dots.forEach((d) => (d.enabled = false))
    this.strength(node, false)
  }

  /** The surface looked at stands out; the others step back, so that one climb reads at a time. */
  private strength(node: Node, on: boolean): void {
    node.focused = on
    const set = (m: Material, alpha: number) => (m.mainPass.baseColor = Draw.tint(m.mainPass.baseColor, alpha))
    set(node.printMaterial, on ? 0.95 : 0.35)
    set(node.tintMaterial, on ? 0.32 : 0.12)
    set(node.rimMaterial, on ? 0.95 : 0.55)
    // Arc, dots, hands.
    const [arc, , hands] = node.climb.materials
    set(arc, on ? 0.95 : 0.22)
    set(hands, on ? 0.9 : 0.25)
  }

  private fade(time: number): void {
    this.fading = this.fading.filter(({node, start}) => {
      const t = (time - start) / FADE
      if (t >= 1) {
        node.root.destroy()
        return false
      }
      for (const m of [node.printMaterial, node.tintMaterial, node.rimMaterial].concat(node.climb.materials)) {
        const c = m.mainPass.baseColor
        m.mainPass.baseColor = Draw.tint(c, Math.min(c.a, 1 - t))
      }
      return true
    })
  }
}
