// Draws the climb map: for every surface a child can get onto, the footprints and arc up to it,
// a tint by level, and a dotted line to a handprint where the child's hands would reach.
import {Age, RULES, Reached, Step, Top, climbSteps, inward, middleOf} from "./RouteLogic"
import {CELL} from "./Surfaces"
import * as Draw from "./Draw"
import * as Shapes from "./Shapes"

/** Level 1, level 2, level 3 and up. */
export const LEVEL_COLORS = [new vec4(0.45, 1.0, 0.9, 1), new vec4(1.0, 0.85, 0.35, 1), new vec4(1.0, 0.55, 0.7, 1)]
export const reachLine = (cm: number) => `hands reach ${cm} cm`

/** Seconds: a level starts this long after the one below it. All three are drawn inside 2 s. */
const LEVEL_GAP = 0.7
/** The top level goes on animating this long. */
const LAST_ANIMATES = 2.5
const PRINT_GAP = 0.06
/** The arc, then the tint, line, handprint and label. */
const ARC_AFTER = 0.2
const DONE_AFTER = 0.4
/** A reached surface is left as drawn until the scan has lost it for this long, so it cannot flicker. */
const KEEP_MISSING = 3
const FADE = 0.4
/** The label stands this far above its surface (cm). */
const LABEL_ABOVE = 10
/** Another surface takes the label once it is this much nearer the middle of the view (degrees). */
const LABEL_HOLD = 4
/** No label when even the nearest surface is this far from the middle of the view (degrees). */
const LABEL_VIEW = 22
const LABEL_SIZE = 80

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
  reach: SceneObject
  /** How far up the child's hands reach from this surface, at the age drawn. */
  height: number
  label: Text
  /** The reach line's foot, and the handprint at its top. */
  foot: vec3
  top: vec3
  printMaterial: Material
  tintMaterial: Material
  reachMaterial: Material
  dimmed: boolean
  missingSince: number
}

export class MapView {
  private nodes = new Map<number, Node>()
  private fading: {node: Node; start: number}[] = []
  readonly root: SceneObject
  private meshes: {[side: number]: RenderMesh} = {}
  private labelled: Node | null = null

  constructor(
    parent: SceneObject,
    private flat: Material,
    private onStep: (obj: SceneObject, step: Step, at: vec3) => void,
    private onTap: (at: vec3) => void
  ) {
    this.root = Shapes.child(parent, "ClimbMap")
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
   * Brings the drawing up to date. A node already drawn stays as it is unless its way up changed.
   * `now`: true when the user changed something, so what is gone goes at once.
   */
  update(map: Reached[], tops: Top[], floorY: number, age: Age, start: {x: number; z: number}, eye: vec3, time: number, changed: boolean): void {
    this.nodes.forEach((node) => {
      const r = map.find((m) => m.id === node.id)
      if (r && r.level === node.level && r.from === node.from) {
        node.missingSince = 0
        return
      }
      // Lost, or its way up went through a surface the scan has lost for the moment.
      const lost = !r || (node.from !== 0 && !tops.some((s) => s.id === node.from))
      if (lost && !changed) {
        if (!node.missingSince) node.missingSince = time
        if (time - node.missingSince < KEEP_MISSING) return
      }
      this.remove(node, time)
    })
    const highest = map.reduce((n, r) => Math.max(n, r.level), 0)
    // Lowest level first, so that each knows when the one below it starts.
    for (const r of map) {
      const surface = tops.find((s) => s.id === r.id)!
      const old = this.nodes.get(r.id)
      if (old) {
        this.shapeTint(old, surface, floorY)
        continue
      }
      const below = this.nodes.get(r.from)
      const at = Math.max(time, below ? below.start + LEVEL_GAP : time + (r.level - 1) * LEVEL_GAP)
      const from = r.from ? tops.find((s) => s.id === r.from)! : null
      const node = this.build(r, surface, from, floorY, age, start, eye, at)
      node.animUntil = at + (r.level === highest ? LAST_ANIMATES : LEVEL_GAP)
      this.nodes.set(r.id, node)
    }
  }

  private build(
    r: Reached,
    surface: Top,
    from: Top | null,
    floorY: number,
    age: Age,
    start: {x: number; z: number},
    eye: vec3,
    at: number
  ): Node {
    const color = LEVEL_COLORS[Math.min(r.level, LEVEL_COLORS.length) - 1]
    const root = Shapes.child(this.root, "Node" + r.id)
    const solid = (c: vec4) => {
      const material = Shapes.flatMaterial(this.flat, c)
      material.mainPass.depthTest = false
      return material
    }
    const printMaterial = Shapes.flatMaterial(this.flat, Draw.tint(Draw.TEAL, 0.95))
    const tintMaterial = Shapes.flatMaterial(this.flat, Draw.tint(color, 0.4))
    const reachMaterial = solid(Draw.tint(color, 1))

    const steps = climbSteps(surface, from, start)
    const prints = steps.map((step) => {
      const obj = Shapes.child(root, "MapPrint")
      const mesh = this.meshes[step.side] || (this.meshes[step.side] = Shapes.polyMesh(Shapes.footprintPolys(step.side)))
      Shapes.addVisual(Shapes.child(obj, "Foot"), mesh, printMaterial, 7)
      const position = Draw.pointFor(step, floorY)
      obj.getTransform().setWorldPosition(position)
      obj.getTransform().setWorldRotation(Draw.yawFor(step.headingX, step.headingZ))
      obj.enabled = false
      if (step.on) this.onStep(obj, step, position)
      return {obj, step}
    })

    const first = steps.findIndex((s) => s.on === surface.id)
    const climb = Draw.buildClimb(root, "MapClimb", this.flat, steps[first - 1], steps[first], surface, floorY, eye)
    climb.obj.enabled = false
    // Many edges are in view at once on the map: the hands are drawn smaller than in the check.
    climb.obj.children.forEach((c) => c.name === "ClimbHand" && c.getTransform().setLocalScale(vec3.one().uniformScale(0.7)))

    const tint = Shapes.child(root, "Tint")
    tint.createComponent("Component.RenderMeshVisual")
    tint.enabled = false

    const middle = inward(surface, middleOf(surface))
    const height = RULES[age].reach
    const foot = new vec3(middle.x, floorY + surface.h + 1, middle.z)
    const top = foot.add(new vec3(0, height, 0))
    const reach = Shapes.child(root, "Reach")
    reach.getTransform().setWorldPosition(foot)
    const dots: Shapes.Poly[] = []
    for (let y = 3; y < height - 8; y += 5) dots.push(Shapes.ellipse(0, y, 0.7, 0.7, false))
    Shapes.addVisual(Shapes.child(reach, "ReachLine"), Shapes.polyMesh(dots), reachMaterial, 33)
    const hand = Shapes.child(reach, "ReachHand", new vec3(0, height - 2, 0))
    hand.getTransform().setLocalScale(vec3.one().uniformScale(1.4))
    Shapes.addVisual(hand, Shapes.polyMesh(Shapes.handPolys()), reachMaterial, 34)
    reach.enabled = false

    const label = Shapes.label(root, "ReachLabel", reachLine(Math.round(surface.h + height)), LABEL_SIZE, vec3.zero())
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
      reach,
      height,
      label,
      foot,
      top,
      printMaterial,
      tintMaterial,
      reachMaterial,
      dimmed: false,
      missingSince: 0,
    }
    this.shapeTint(node, surface, floorY)
    return node
  }

  private shapeTint(node: Node, surface: Top, floorY: number): void {
    const key = surface.cells.length + ":" + Math.round(surface.h)
    if (key === node.tintKey) return
    node.tintKey = key
    // The measured height settles as the scan fills in: the line, handprint and label follow it.
    node.foot.y = floorY + surface.h + 1
    node.top = node.foot.add(new vec3(0, node.height, 0))
    node.reach.getTransform().setWorldPosition(node.foot)
    node.label.text = reachLine(Math.round(surface.h + node.height))
    const r = CELL / 2
    const y = floorY + surface.h + 0.4
    const quads = surface.cells.slice(0, 1500).map((c) => ({
      points: [new vec3(c.x - r, y, c.z + r), new vec3(c.x + r, y, c.z + r), new vec3(c.x + r, y, c.z - r), new vec3(c.x - r, y, c.z - r)],
    }))
    const visual = node.tint.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mesh = Shapes.polyMesh(quads)
    visual.mainMaterial = node.tintMaterial
    visual.renderOrder = 2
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
      if (age >= ARC_AFTER) node.climb.obj.enabled = true
      if (age < DONE_AFTER) continue
      node.tint.enabled = true
      node.reach.enabled = true
      // The line and handprint turn to face the user, staying upright.
      const toEye = eye.sub(node.foot)
      node.reach.getTransform().setWorldRotation(quat.angleAxis(Math.atan2(toEye.x, toEye.z), vec3.up()))
      if (time < node.animUntil) Draw.moveDots(node.climb, eye, time)
      else if (!node.dimmed) this.dim(node)
    }
    this.placeLabel(eye, forward)
    this.fade(time)
  }

  /** One label at a time: over the reached surface nearest the middle of the view. */
  private placeLabel(eye: vec3, forward: vec3): void {
    const off = (n: Node) => Math.acos(MathUtils.clamp(n.foot.sub(eye).normalize().dot(forward), -1, 1)) * MathUtils.RadToDeg
    let best: Node | null = null
    for (const n of this.list()) {
      if (n.reach.enabled && (!best || off(n) < off(best))) best = n
    }
    let current = this.labelled && this.nodes.get(this.labelled.id) === this.labelled && this.labelled.reach.enabled ? this.labelled : null
    // It stays while the user looks there.
    if (best && (!current || off(current) > off(best) + LABEL_HOLD)) current = best
    if (current && off(current) > LABEL_VIEW) current = null
    if (this.labelled && this.labelled !== current) this.labelled.label.getSceneObject().enabled = false
    this.labelled = current
    if (!current) return
    const obj = current.label.getSceneObject()
    const at = current.foot.add(new vec3(0, LABEL_ABOVE - 1, 0))
    obj.getTransform().setWorldPosition(at)
    obj.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    obj.getTransform().setWorldScale(vec3.one().uniformScale(Math.max(1, eye.distance(at) / 130)))
    obj.enabled = true
  }

  /** An earlier level settles: fainter, no moving dots, no label. */
  private dim(node: Node): void {
    node.dimmed = true
    node.climb.dots.forEach((d) => (d.enabled = false))
    node.printMaterial.mainPass.baseColor = Draw.tint(Draw.TEAL, 0.55)
    node.tintMaterial.mainPass.baseColor = Draw.tint(node.tintMaterial.mainPass.baseColor, 0.22)
    node.reachMaterial.mainPass.baseColor = Draw.tint(node.reachMaterial.mainPass.baseColor, 0.45)
    // Arc, dots, hands.
    const [arc, , hands] = node.climb.materials
    arc.mainPass.baseColor = Draw.tint(arc.mainPass.baseColor, 0.4)
    hands.mainPass.baseColor = Draw.tint(hands.mainPass.baseColor, 0.3)
  }

  private fade(time: number): void {
    this.fading = this.fading.filter(({node, start}) => {
      const t = (time - start) / FADE
      if (t >= 1) {
        node.root.destroy()
        return false
      }
      for (const m of [node.printMaterial, node.tintMaterial, node.reachMaterial].concat(node.climb.materials)) {
        const c = m.mainPass.baseColor
        m.mainPass.baseColor = Draw.tint(c, Math.min(c.a, 1 - t))
      }
      return true
    })
  }
}
