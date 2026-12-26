// Shared checks for the climb map scenarios.
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {climbMap, Reached} from "../Scripts/RouteLogic"
import {Node} from "../Scripts/MapView"
import * as d from "./TiptoeDriver"

export const PRINTS_AFTER = 0.4

/** The room is known and every node of the map has been drawn. */
export async function mapDrawn(timeoutMs: number = 10000): Promise<d.Room> {
  const room = await d.room()
  await waitUntil(() => d.lens().phase === "map" && d.lens().mapNodes().length > 0, timeoutMs, () => "a map")
  await waitUntil(() => d.lens().mapNodes().every(drawn), timeoutMs, () => "every climb drawn")
  return room
}

export function drawn(node: Node): boolean {
  return node.tint.enabled && node.reach.enabled && node.climb.obj.enabled && node.prints.every((p) => p.obj.enabled)
}

/** What the route rules give for the surfaces seen now. */
export function expected(): Reached[] {
  const tops = d.lens().surfaceList()
  const eye = d.cameraObject().getTransform().getWorldPosition()
  return climbMap(tops, d.lens().currentAge, {x: eye.x, z: eye.z}, d.lens().mapNodes().map((n) => ({id: n.id, level: n.level, from: n.from})))
}

export function describe(): string {
  const tops = d.lens().surfaceList()
  return d
    .lens()
    .mapNodes()
    .map((n) => {
      const s = tops.find((t) => t.id === n.id)!
      return `L${n.level} #${n.id}<${n.from} ${Math.round(s.h)}cm x${s.cells.length}`
    })
    .join("; ")
}

export function nodeFor(x: number, z: number, h: number): Node | undefined {
  const s = d.surfaceAt(x, z, h)
  return s && d.lens().mapNodes().find((n) => n.id === s.id)
}
