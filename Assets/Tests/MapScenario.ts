import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {mapLine} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Map 1: with no pinch, every surface the rules allow is drawn within 2 s, and nothing else is. */
@component
export class MapScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    await sleep(3000)
    // Every climb drawn, and nothing that was taken away still fading.
    await waitUntil(
      () => d.lens().mapNodes().every(m.drawn) && findSceneObjectByName("ClimbMap")!.getChildrenCount() === d.lens().mapNodes().length,
      3000,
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
      expect(node.prints.filter((p) => p.step.on === node.from).length >= 2, "prints up to it").toBe(true)
      expect(node.reach.getChildrenCount(), "dotted line and handprint").toBe(2)
    }
    print("[Tiptoe map] slowest drawn " + slowest.toFixed(2) + " s after it could be")

    // Nothing is drawn on any other surface.
    const root = findSceneObjectByName("ClimbMap")!
    expect(root.getChildrenCount(), "one drawing per reached surface").toBe(lens.mapNodes().length)
    const shown = findSceneObjectByName("Tiptoe")!
      .children.filter((o) => o.enabled && !o.name.startsWith("Tap"))
      .map((o) => o.name)
      .sort()
    expect(shown.join(), "nothing else on show").toBe("AgeSliderPanel,ClimbMap,MessageLine")
    expect(lens.printCount).toBe(0)
    expect(lens.lineText).toBe(mapLine(lens.mapNodes().length))
  }
}
