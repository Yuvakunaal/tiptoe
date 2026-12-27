import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {mapLine} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Map 1: with no pinch, every surface the rules allow is drawn within 2 s, and nothing else is. */
import {sleep} from "Leaf.lspkg/Utils/common/Utils"

@component
export class MapScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    const drawings = () => findSceneObjectByName("ClimbMap")!.children.filter((o) => o.name.startsWith("Node")).length
    // No surface blinks: a drawing goes only when the scan has lost its surface for 3 s (it joined a
    // neighbour, or turned out to be floor), and none comes back where one was taken away.
    const drawnAt = new Map<number, {start: number; foot: vec3}>()
    const seenAt = new Map<number, number>()
    const gone: vec3[] = []
    const faults: string[] = []
    const until = getTime() + 10
    await waitUntil(
      () => {
        const now = getTime()
        d.lens().surfaceList().forEach((s) => seenAt.set(s.id, now))
        const nodes = d.lens().mapNodes()
        drawnAt.forEach((old, id) => {
          if (nodes.some((n) => n.id === id && n.start === old.start)) return
          const missing = now - (seenAt.get(id) || 0)
          if (missing < 2.9) faults.push(`#${id} taken away after ${missing.toFixed(1)} s missing`)
          else print(`[Tiptoe map] #${id} taken away after ${missing.toFixed(1)} s missing`)
          gone.push(old.foot)
          drawnAt.delete(id)
        })
        for (const n of nodes) {
          if (drawnAt.has(n.id)) continue
          if (gone.some((p) => Math.hypot(p.x - n.foot.x, p.z - n.foot.z) < 20 && Math.abs(p.y - n.foot.y) < 5)) {
            faults.push(`#${n.id} came back`)
          }
          drawnAt.set(n.id, {start: n.start, foot: n.foot.add(vec3.zero())})
        }
        return now >= until
      },
      12000,
      () => "10 s of the map"
    )
    expect(faults.join("; "), "surfaces blinking").toBe("")
    // Every climb drawn, nothing still fading, and every drawing's surface still seen by the scan
    // (one the scan has just lost stays on screen for up to 3 s).
    await waitUntil(
      () =>
        d.lens().mapNodes().every((n) => m.drawn(n) && d.lens().surfaceList().some((s) => s.id === n.id)) &&
        drawings() === d.lens().mapNodes().length,
      5000,
      () => "every climb drawn and no other"
    )
    const lens = d.lens()
    print("[Tiptoe map] " + room.name + ": " + m.describe())
    print("[Tiptoe map] surfaces seen: " + lens.surfaceList().map((s) => `#${s.id} ${Math.round(s.h)}cm x${s.cells.length}`).join("; "))

    const ids = (list: {id: number}[]) => list.map((n) => n.id).sort((a, b) => a - b).join()
    expect(ids(lens.mapNodes()), "the map is what the rules allow").toBe(ids(m.expected()))
    for (const want of room.surfaces) {
      expect(m.nodeFor(want.x, want.z, want.h) !== undefined, "surface at " + want.h + " cm on the map").toBe(true)
    }

    let slowest = 0
    for (const node of lens.mapNodes()) {
      const surface = lens.surfaceList().find((s) => s.id === node.id)!
      // Counted from when the surface was found, or the floor first held still if that was later.
      const after = node.start + m.PRINTS_AFTER - Math.max(surface.foundAt, lens.floorSteadySince + 1)
      slowest = Math.max(slowest, after)
      expect(after <= 2, "surface " + Math.round(surface.h) + " cm drawn after " + after.toFixed(2) + " s").toBe(true)
      expect(node.prints.filter((p) => p.step.on === node.id).length >= 2, "prints onto it").toBe(true)
      // The way up: its branch of the floor tree, or prints on the surface it is climbed from.
      const takeOff = node.climb.path(0)
      const near = (o: SceneObject) => {
        const p = o.getTransform().getWorldPosition()
        return Math.hypot(p.x - takeOff.x, p.z - takeOff.z) < 12
      }
      if (node.from) {
        const from = lens.mapNodes().find((n) => n.id === node.from)!
        const on = from.prints.concat(node.prints).filter((p) => p.step.on === node.from)
        expect(on.length >= 1, "prints on the surface below").toBe(true)
      } else {
        expect(lens.trunkPrints().some(near), "a branch of the floor tree ends at the climb").toBe(true)
      }
      // No arc rises more than 12 cm above the higher surface.
      const higher = Math.max(takeOff.y - 0.8, lens.floorHeight! + surface.h)
      let peak = -Infinity
      for (let k = 0; k <= 40; k++) peak = Math.max(peak, node.climb.path(k / 40).y)
      expect(peak + 1 - higher <= 12, "arc " + (peak + 1 - higher).toFixed(1) + " cm above").toBe(true)
    }
    print("[Tiptoe map] slowest drawn " + slowest.toFixed(2) + " s after it could be")

    // Nothing is drawn on any other surface.
    const root = findSceneObjectByName("ClimbMap")!
    expect(drawings(), "one drawing per reached surface").toBe(lens.mapNodes().length)
    // No dotted lines or floating handprints.
    const names: string[] = []
    const walk = (o: SceneObject) => o.children.forEach((c) => (names.push(c.name), walk(c)))
    walk(root)
    expect(names.filter((n) => n.startsWith("Reach") && n !== "ReachLabel").join(), "no reach lines").toBe("")
    // One tree on the floor: no footprint drawn twice, and each joined to the next.
    const tree = lens.trunkPrints().map((o) => o.getTransform().getWorldPosition())
    expect(tree.length > 1, "a floor tree").toBe(true)
    tree.forEach((a, i) => {
      expect(tree.slice(i + 1).every((b) => a.distance(b) > 3), "no footprint twice").toBe(true)
      expect(tree.some((b, k) => k !== i && a.distance(b) < 30), "joined to the tree").toBe(true)
    })
    expect(lens.panelCovers(), "footprints, arcs or labels behind the control or heading").toBe(0)
    const shown = findSceneObjectByName("Tiptoe")!
      .children.filter((o) => o.enabled && !o.name.startsWith("Tap"))
      .map((o) => o.name)
      .sort()
    expect(shown.join(), "nothing else on show").toBe("Badges,ClimbMap,Panel")
    expect(lens.printCount).toBe(0)
    // Every climb is numbered by how many climbs it takes, and the answer came with one chime.
    await sleep(1500)
    expect(lens.stepNumbers.join(), "a badge for every climb").toBe(
      lens.mapNodes().map((n) => n.level).sort((a, b) => a - b).join()
    )
    expect(lens.chimeCount, "one chime with the answer").toBe(1)
    await d.panelClear("map")
    expect(lens.lineText).toBe(mapLine(lens.mapNodes().length))
  }
}
