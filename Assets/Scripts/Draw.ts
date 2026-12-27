// Footprints, climb arcs and hands, shared by the climb map and the one-item check.
import {Step, Top, climbEdge, inward, nearest} from "./RouteLogic"
import {CELL} from "./Surfaces"
import * as Shapes from "./Shapes"

export const TEAL = new vec4(0.45, 1.0, 0.9, 1)
export const PALE = new vec4(0.6, 0.75, 1.0, 1)
export const BRIGHT = new vec4(1, 0.95, 0.75, 1)

export const ARC_DOTS = 5
/** Arc line and moving dot radii (cm), and how far an arc peaks over the higher footprint: with the
 * dot's radius and the print's own height, nothing rises 12 cm above the higher surface. */
const ARC_RADIUS = 0.75
const ARC_DOT_RADIUS = 1
const ARC_OVER = 9
/** An arc looks at least this wide (cm), and this wide for its apparent height: it is bowed to make up. */
const ARC_WIDE = 18
const ARC_SHAPE = 0.6
/** An arc draws itself from the bottom up in this long. */
export const ARC_DRAW = 0.5
/** Trips a dot makes along its arc each second. */
const DOT_SPEED = 0.6

export type Path3 = (t: number) => vec3
/** One level to the next: the arc with its moving dots, and the two hands on the edge. */
export type Climb = {
  obj: SceneObject
  materials: Material[]
  dots: SceneObject[]
  path: Path3
  /** The footprints it goes between, and when it began to draw (-1 before that). */
  from: Step
  to: Step
  born: number
  arc: RenderMeshVisual
  drawn: number
}

/** Extends the arc towards its top until it is whole. */
export function growArc(climb: Climb, now: number): void {
  if (climb.born < 0 || climb.drawn >= 1) return
  climb.drawn = Math.min(1, Math.max(0.04, (now - climb.born) / ARC_DRAW))
  climb.arc.mesh = Shapes.tubeMesh(climb.path, ARC_RADIUS, climb.drawn)
}

export function tint(color: vec4, alpha: number): vec4 {
  return new vec4(color.r, color.g, color.b, alpha)
}

export function pointFor(step: Step, floorY: number): vec3 {
  // Left and right feet sit either side of the walking line.
  const offset = step.side * 4.5
  return new vec3(step.x - step.headingZ * offset, floorY + step.h + 0.8, step.z + step.headingX * offset)
}

export function yawFor(headingX: number, headingZ: number): quat {
  return quat.angleAxis(Math.atan2(-headingX, -headingZ), vec3.up())
}

/** A rounded arch from one footprint to the next, peaking ARC_OVER above the higher one. */
export function arcPath(a: vec3, b: vec3): Path3 {
  const peak = Math.max(a.y, b.y) + ARC_OVER
  const height = (k: number, t: number) => {
    const u = 1 - t
    return u * u * u * a.y + 3 * u * t * k + t * t * t * b.y
  }
  // The height of the two control points that puts the top of the curve at the peak.
  let low = Math.min(a.y, b.y)
  let high = peak + 2 * Math.abs(b.y - a.y) + 4 * ARC_OVER
  for (let i = 0; i < 24; i++) {
    const k = (low + high) / 2
    let top = -Infinity
    for (let j = 0; j <= 40; j++) top = Math.max(top, height(k, j / 40))
    if (top > peak) high = k
    else low = k
  }
  return (t: number) => {
    const along = t * t * (3 - 2 * t)
    return new vec3(a.x + (b.x - a.x) * along, height(low, t), a.z + (b.z - a.z) * along)
  }
}

/**
 * The same arch, bowed to one side when, from where the user stands, it is much taller than it
 * is wide, so that it never shows as a straight stick.
 */
function opened(path: Path3, eye: vec3): Path3 {
  const view = path(0.5).sub(eye).normalize()
  const right = view.cross(vec3.up()).normalize()
  const up = right.cross(view)
  const chord = path(1).sub(path(0))
  const across = chord.dot(right)
  const tall = chord.dot(up)
  const wide = Math.max(ARC_WIDE, ARC_SHAPE * Math.abs(tall))
  // Away from the far end, so that the top stays round: bowing towards it pinches a hairpin.
  const bow = right.uniformScale((across * tall >= 0 ? -1 : 1) * Math.max(0, wide - Math.abs(across)))
  return (t: number) => path(t).add(bow.uniformScale(Math.sin(Math.PI * t)))
}

/** The arc from one level to the next, its moving dots, and both hands on the edge being climbed. */
export function buildClimb(
  parent: SceneObject,
  name: string,
  flat: Material,
  from: Step,
  to: Step,
  surface: Top | undefined,
  floorY: number,
  eye: vec3
): Climb {
  const path = opened(arcPath(pointFor(from, floorY), pointFor(to, floorY)), eye)
  const obj = Shapes.child(parent, name)
  const solid = (color: vec4) => {
    const material = Shapes.flatMaterial(flat, color)
    material.mainPass.depthTest = false
    return material
  }
  const line = solid(tint(TEAL, 1))
  const dot = solid(tint(BRIGHT, 1))
  const hand = solid(tint(BRIGHT, 1))

  const arc = Shapes.addVisual(Shapes.child(obj, "Arc"), Shapes.tubeMesh(path, ARC_RADIUS, 0.04), line, 30)

  const mesh = Shapes.polyMesh([Shapes.ellipse(0, 0, ARC_DOT_RADIUS, ARC_DOT_RADIUS, false)])
  const dots: SceneObject[] = []
  for (let i = 0; i < ARC_DOTS; i++) {
    const d = Shapes.child(obj, "ArcDot")
    Shapes.addVisual(d, mesh, dot, 31)
    dots.push(d)
  }

  if (surface) {
    const grip = climbEdge(surface, {x: from.x, z: from.z})
    const yaw = yawFor(grip.headingX, grip.headingZ)
    // -1 is the left hand, 1 the right, either side of the feet.
    for (const side of [-1, 1]) {
      const flatHand = Shapes.handPolys().map((p) => ({points: p.points.map((v) => new vec3(v.x * side * 1.9, 0, -v.y * 1.9))}))
      const h = Shapes.child(obj, "ClimbHand")
      Shapes.addVisual(h, Shapes.polyMesh(flatHand), hand, 32)
      const offset = side * 15
      let at = {x: grip.x - grip.headingZ * offset, z: grip.z + grip.headingX * offset}
      // A narrow seat: a hand that would hang in the air goes on the nearest scanned square.
      const cell = nearest(surface, at).cell
      if (Math.hypot(cell.x - at.x, cell.z - at.z) > CELL) at = cell
      at = inward(surface, at)
      h.getTransform().setWorldPosition(new vec3(at.x, floorY + to.h + 1.2, at.z))
      h.getTransform().setWorldRotation(yaw)
    }
  }
  return {obj, materials: [line, dot, hand], dots, path, from, to, born: -1, arc, drawn: 0.04}
}

export function moveDots(climb: Climb, eye: vec3, now: number): void {
  climb.dots.forEach((d, i) => {
    if (climb.drawn < 1) return d.getTransform().setWorldPosition(climb.path(0))
    const at = climb.path((now * DOT_SPEED + i / ARC_DOTS) % 1)
    d.getTransform().setWorldPosition(at)
    d.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
  })
}
