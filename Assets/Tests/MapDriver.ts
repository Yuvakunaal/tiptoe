// Shared checks for the climb map scenarios.
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {climbMap, Reached} from "../Scripts/RouteLogic"
import {Node} from "../Scripts/MapView"
import * as d from "./TiptoeDriver"

export const PRINTS_AFTER = 0.4

/** The room is known and every node of the map has been drawn. */
export async function mapDrawn(timeoutMs: number = 10000): Promise<d.Room> {
  const room = await d.room()
  await waitUntil(() => d.lens().phase === "map" && d.lens().mapNodes().length > 0, timeoutMs, () => "a map")
  await waitUntil(() => d.lens().mapNodes().every((n) => drawn(n) && seen(n)), timeoutMs, () => "every climb drawn")
  return room
}

/** The scan still lists the surface: one it has just lost stays drawn for up to 3 s. */
export function seen(node: Node): boolean {
  return d.lens().surfaceList().some((s) => s.id === node.id)
}

/**
 * The same surfaces on the map for 5 s, or longer. For the first several seconds the scan is still joining
 * small patches to their neighbours, so a list taken then is not one to compare with later.
 */
export async function steady(timeoutMs: number = 45000, forSeconds: number = 5): Promise<void> {
  let key = ""
  let since = getTime()
  await waitUntil(
    () => {
      const nodes = d.lens().mapNodes()
      const now = nodes.map((n) => n.id).sort().join()
      if (now !== key || !nodes.every((n) => drawn(n) && seen(n))) {
        key = now
        since = getTime()
      }
      return getTime() - since >= forSeconds
    },
    timeoutMs,
    () => "a steady map"
  )
}

export function drawn(node: Node): boolean {
  return (
    node.tint.enabled &&
    node.climb.obj.enabled &&
    node.prints.every((p) => p.obj.enabled) &&
    d.lens().trunkPrints().every((p) => p.enabled)
  )
}

/** What the route rules give for the surfaces seen now. */
export function expected(): Reached[] {
  const tops = d.lens().mapSurfaces()
  const eye = d.cameraObject().getTransform().getWorldPosition()
  return climbMap(tops, d.lens().currentAge, {x: eye.x, z: eye.z}, d.lens().mapNodes().map((n) => ({id: n.id, level: n.level, from: n.from})))
}

export function describe(): string {
  const tops = d.lens().mapSurfaces()
  return d
    .lens()
    .mapNodes()
    .map((n) => {
      const s = tops.find((t) => t.id === n.id)
      return `L${n.level} #${n.id}<${n.from} ` + (s ? `${Math.round(s.h)}cm x${s.cells.length}` : "(just lost)")
    })
    .join("; ")
}

/** Looks towards the written-down second-level surface until it is on the map, then looks back. */
export async function findSecond(room: d.Room): Promise<Node> {
  const found = () => nodeFor(room.second.x, room.second.z, room.second.h)
  if (!found()) {
    await turning(async (turn, walk) => {
      walk(room.second.walkX, room.second.walkZ)
      for (const [yaw, pitch] of [[0, 0], [8, 8], [-8, -8]]) {
        turn(room.second.yaw + yaw, room.second.pitch + pitch)
        await sleep(900)
      }
    })
  }
  await waitUntil(
    () => found() !== undefined && d.lens().mapNodes().every((n) => drawn(n) && seen(n)),
    8000,
    () => "the second-level surface"
  )
  return found()!
}

/** Degrees between the middle of the view and a point. */
export function offView(point: vec3): number {
  const camera = d.cameraObject().getTransform()
  const back = camera.getWorldRotation().multiplyVec3(vec3.forward())
  return Math.acos(Math.max(-1, Math.min(1, point.sub(camera.getWorldPosition()).normalize().dot(back.uniformScale(-1))))) * MathUtils.RadToDeg
}

export function labelled(): Node[] {
  return d.lens().mapNodes().filter((n) => n.label.getSceneObject().enabled)
}

export function nodeFor(x: number, z: number, h: number): Node | undefined {
  const s = d.surfaceAt(x, z, h)
  return s && d.lens().mapNodes().find((n) => n.id === s.id)
}

/** Stand-in for turning the head: pause tracking and point the camera. Degrees from the start view. */
export async function turning(
  run: (
    turn: (yaw: number, pitch: number) => void,
    walk: (x: number, z: number) => void,
    lookAt: (point: vec3) => void
  ) => Promise<void>
): Promise<void> {
  const camera = d.cameraObject()
  const tracking = camera.getComponent("Component.DeviceTracking")
  const transform = camera.getTransform()
  const start = transform.getWorldRotation()
  const from = transform.getWorldPosition()
  const back = start.multiplyVec3(vec3.forward())
  const facing = Math.atan2(back.x, back.z)
  tracking.enabled = false
  try {
    await run(
      (yaw, pitch) => {
        const turned = quat.angleAxis(facing + yaw * MathUtils.DegToRad, vec3.up())
        transform.setWorldRotation(turned.multiply(quat.angleAxis(pitch * MathUtils.DegToRad, vec3.right())))
      },
      // Stand-in for walking: cm across and along the floor from the start.
      (x, z) => transform.setWorldPosition(from.add(new vec3(x, 0, z))),
      (point) => {
        const to = point.sub(transform.getWorldPosition()).normalize()
        const turned = quat.angleAxis(Math.atan2(-to.x, -to.z), vec3.up())
        transform.setWorldRotation(turned.multiply(quat.angleAxis(Math.asin(to.y), vec3.right())))
      }
    )
  } finally {
    transform.setWorldPosition(from)
    transform.setWorldRotation(start)
    tracking.enabled = true
  }
}
