// Numbered badges on the climbs. Only the step being looked at says how far up it is.
import {upLine} from "./RouteLogic"
import * as Shapes from "./Shapes"

const RADIUS = 3.2
/** A badge stands this far above where its climb lands, and its line this far above the badge (cm). */
const LIFT = 8
const LINE_ABOVE = 6.5
const POP_SECONDS = 0.25
/** Half the size of the "up N cm" line (cm). */
const LINE_HALF_WIDTH = 17
const LINE_HALF_HEIGHT = 2.5
/** A badge this near the middle of the view is the step being looked at (degrees). */
const LOOK = 8

export type Avoid = {at: vec3; halfWidth: number; halfHeight: number}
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
    this.material = Shapes.flatMaterial(flat, new vec4(0.03, 0.52, 0.48, 1))
    this.material.mainPass.depthTest = false
    this.line = Shapes.label(this.parent, "StepRise", "", 130, vec3.zero())
    this.line.renderOrder = 36
    this.line.getSceneObject().enabled = false
  }

  /** The badges that should be on show now; new ones pop in. */
  tick(steps: Step[], now: number, eye: vec3, forward: vec3, avoid: Avoid | null = null): void {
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
      if (avoid) at = below(avoid, at, eye, RADIUS * scaleFor(eye, at))
      at = apart(at, placed, eye)
      placed.push(at)
      const t = badge.obj.getTransform()
      t.setWorldPosition(at)
      t.setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
      // Up past full size and back.
      const k = Math.min(1, (now - badge.born) / POP_SECONDS)
      const pop = k + Math.sin(k * Math.PI) * 0.3
      t.setWorldScale(vec3.one().uniformScale(Math.max(0.01, pop) * scaleFor(eye, at)))
    }
    this.look(eye, forward, avoid)
  }

  /** World positions and radii, for keeping the panel off them. */
  marks(): {at: vec3; radius: number}[] {
    const marks: {at: vec3; radius: number}[] = []
    this.badges.forEach((b) => marks.push({at: b.obj.getTransform().getWorldPosition(), radius: RADIUS + 1}))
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

  private look(eye: vec3, forward: vec3, avoid: Avoid | null): void {
    const off = (b: Badge) =>
      Math.acos(MathUtils.clamp(b.obj.getTransform().getWorldPosition().sub(eye).normalize().dot(forward), -1, 1)) * MathUtils.RadToDeg
    let best: Badge | null = null
    this.badges.forEach((b) => {
      if (!best || off(b) < off(best)) best = b
    })
    this.looked = best && off(best) <= LOOK ? best : null
    const obj = this.line.getSceneObject()
    obj.enabled = !!this.looked
    if (!this.looked) return
    this.line.text = upLine(this.looked.step.up, this.looked.step.limit)
    const badge = this.looked.obj.getTransform().getWorldPosition()
    const lift = new vec3(0, LINE_ABOVE * scaleFor(eye, this.looked.step.at), 0)
    let at = badge.add(lift)
    // Where it would run into the label above a surface, it goes under its badge.
    if (avoid && below(avoid, at, eye, LINE_HALF_HEIGHT, LINE_HALF_WIDTH) !== at) at = below(avoid, badge.sub(lift), eye, LINE_HALF_HEIGHT, LINE_HALF_WIDTH)
    obj.getTransform().setWorldPosition(at)
    obj.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    obj.getTransform().setWorldScale(vec3.one().uniformScale(scaleFor(eye, at)))
  }
}

/** A badge that would be seen over the label moves to just under it. */
function below(label: Avoid, at: vec3, eye: vec3, radius: number, halfWidth: number = radius): vec3 {
  const out = label.at.sub(eye).normalize()
  const right = out.cross(vec3.up()).normalize()
  const up = right.cross(out)
  const ray = at.sub(eye)
  const t = label.at.sub(eye).dot(out) / ray.dot(out)
  if (!(t > 0)) return at
  const offset = eye.add(ray.uniformScale(t)).sub(label.at)
  const x = offset.dot(right)
  const y = offset.dot(up)
  const r = radius * t
  if (Math.abs(x) >= label.halfWidth + halfWidth * t || Math.abs(y) >= label.halfHeight + r) return at
  return at.add(up.uniformScale((-(label.halfHeight + r) - y) / t))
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
