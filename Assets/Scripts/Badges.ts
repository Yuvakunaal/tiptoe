// Numbered badges on the climbs. In "Check an item" the step being looked at also says how far up it
// is; on the map that is part of the surface's label, which stands beside the badge.
import {upLine} from "./RouteLogic"
import * as Shapes from "./Shapes"

export const RADIUS = 3.2
/** A badge stands this far above where its climb lands, and its line this far above the badge (cm). */
const LIFT = 8
const LINE_ABOVE = 8.5
const POP_SECONDS = 0.25
/** A badge this near the middle of the view is the step being looked at (degrees). */
const LOOK = 8

export type Step = {key: string; at: vec3; number: number; up: number; limit: number}
type Badge = {obj: SceneObject; number: Text; born: number; step: Step}

export class Badges {
  private badges = new Map<string, Badge>()
  private disc: RenderMesh
  private material: Material
  private line: Text
  private looked: Badge | null = null

  private parent: SceneObject

  constructor(root: SceneObject, flat: Material) {
    this.parent = Shapes.child(root, "Badges")
    this.disc = Shapes.polyMesh([Shapes.ellipse(0, 0, RADIUS, RADIUS, false)])
    this.material = Shapes.flatMaterial(flat, new vec4(0.02, 0.34, 0.31, 1))
    this.material.mainPass.depthTest = false
    this.line = Shapes.label(this.parent, "StepRise", "", 130, vec3.zero())
    this.line.renderOrder = 36
    Shapes.plate(this.line)
    this.line.getSceneObject().enabled = false
  }

  /**
   * The badges that should be on show now; new ones pop in. One that the edge of the display would
   * cut is hidden.
   */
  tick(steps: Step[], now: number, eye: vec3, forward: vec3, whole: (at: vec3, radius: number) => boolean, line: boolean): void {
    const wanted = new Set(steps.map((s) => s.key))
    this.badges.forEach((b, key) => {
      if (wanted.has(key)) return
      b.obj.destroy()
      this.badges.delete(key)
    })
    const placed: vec3[] = []
    for (const step of steps) {
      let badge = this.badges.get(step.key)
      if (!badge) this.badges.set(step.key, (badge = this.build(step, now)))
      badge.step = step
      let at = step.at.add(new vec3(0, LIFT, 0))
      at = apart(at, placed, eye)
      placed.push(at)
      const t = badge.obj.getTransform()
      t.setWorldPosition(at)
      t.setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
      // Up past full size and back.
      const k = Math.min(1, (now - badge.born) / POP_SECONDS)
      const pop = k + Math.sin(k * Math.PI) * 0.3
      t.setWorldScale(vec3.one().uniformScale(Math.max(0.01, pop) * scaleFor(eye, at)))
      badge.obj.enabled = whole(at, RADIUS * scaleFor(eye, at))
    }
    this.look(eye, forward, line)
  }

  /** Where a climb's badge stands, if it has one. */
  at(key: string): vec3 | null {
    const badge = this.badges.get(key)
    return badge ? badge.obj.getTransform().getWorldPosition() : null
  }

  /** Where the badges on show stand. */
  shown(): vec3[] {
    const all: vec3[] = []
    this.badges.forEach((b) => b.obj.enabled && all.push(b.obj.getTransform().getWorldPosition()))
    return all
  }

  /** World positions and radii, for keeping the panel off them. */
  marks(): {at: vec3; radius: number}[] {
    const marks: {at: vec3; radius: number}[] = []
    this.shown().forEach((at) => marks.push({at, radius: RADIUS + 1}))
    if (this.line.getSceneObject().enabled) marks.push({at: this.line.getSceneObject().getTransform().getWorldPosition(), radius: 10})
    return marks
  }

  numbers(): number[] {
    const all: number[] = []
    this.badges.forEach((b) => all.push(b.step.number))
    return all.sort((a, b) => a - b)
  }

  get rise(): string {
    return this.line.getSceneObject().enabled ? this.line.text : ""
  }

  private build(step: Step, now: number): Badge {
    const obj = Shapes.child(this.parent, "Badge")
    Shapes.addVisual(obj, this.disc, this.material, 34)
    const number = Shapes.label(obj, "Number", String(step.number), 170, new vec3(0, 0, 0.2))
    number.renderOrder = 35
    obj.getTransform().setLocalScale(vec3.one().uniformScale(0.01))
    return {obj, number, born: now, step}
  }

  private look(eye: vec3, forward: vec3, line: boolean): void {
    const off = (b: Badge) =>
      Math.acos(MathUtils.clamp(b.obj.getTransform().getWorldPosition().sub(eye).normalize().dot(forward), -1, 1)) * MathUtils.RadToDeg
    let best: Badge | null = null
    this.badges.forEach((b) => {
      if (!best || off(b) < off(best)) best = b
    })
    this.looked = line && best && off(best) <= LOOK ? best : null
    const obj = this.line.getSceneObject()
    obj.enabled = !!this.looked
    if (!this.looked) return
    this.line.text = upLine(this.looked.step.up, this.looked.step.limit)
    const badge = this.looked.obj.getTransform().getWorldPosition()
    const lift = new vec3(0, LINE_ABOVE * scaleFor(eye, this.looked.step.at), 0)
    const at = badge.add(lift)
    obj.getTransform().setWorldPosition(at)
    obj.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    obj.getTransform().setWorldScale(vec3.one().uniformScale(scaleFor(eye, at)))
  }
}

/** Steps a badge sideways until it is not seen over one already placed. */
function apart(at: vec3, others: vec3[], eye: vec3): vec3 {
  let moved = at
  for (let i = 0; i < 6; i++) {
    const ray = moved.sub(eye).normalize()
    const gap = Math.atan((2.2 * RADIUS * scaleFor(eye, moved)) / eye.distance(moved))
    const hit = others.find((o) => Math.acos(MathUtils.clamp(o.sub(eye).normalize().dot(ray), -1, 1)) < gap)
    if (!hit) break
    const right = ray.cross(vec3.up()).normalize()
    const side = moved.sub(hit).dot(right) < 0 ? -1 : 1
    moved = moved.add(right.uniformScale(side * RADIUS * scaleFor(eye, moved)))
  }
  return moved
}

/** Kept readable from far off. */
function scaleFor(eye: vec3, at: vec3): number {
  return Math.max(1, eye.distance(at) / 180)
}
