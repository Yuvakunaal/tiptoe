import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {AGES, fromOutline, outlines} from "../Scripts/RouteLogic"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Items on furniture, where the walk or the reach used to go under or through it. */
const SPOTS = {
  "Colorful Home": [{x: 0, h: 37, z: -285}, {x: -67, h: 73, z: -359}],
  "Sunlit Room": [{x: 0, h: 37, z: -481}, {x: 0, h: 34, z: -295}],
}

/**
 * A child never stands under or inside a raised surface: nothing drawn is inside a higher surface's
 * outline, and no dot of the reach line is inside furniture. Map and Check modes. The 10 cm margin
 * is for planning (tests/route.test.ts): the scan may grow closer to what is already drawn.
 */
export class StandingChecks {
  faults: string[] = []

  /** Prints, each at the height the child stands there (cm above the floor). */
  prints(when: string, positions: vec3[]): void {
    const floor = d.lens().floorHeight!
    const outs = outlines(d.lens().surfaceList())
    for (const p of positions) {
      const h = p.y - floor
      for (const o of outs) {
        if (o.h > h + 3 && fromOutline(p, o.ring) === 0) {
          this.faults.push(`${when}: print at ${p.x.toFixed(0)},${p.z.toFixed(0)} is inside the ${o.h.toFixed(0)} cm outline`)
          break
        }
      }
    }
  }

  /** The line may end on top of the surface holding the item, never go inside one. */
  reach(when: string, dots: vec3[]): void {
    const floor = d.lens().floorHeight!
    for (const p of dots) {
      for (const s of d.lens().surfaceList()) {
        if (s.moved || s.h < 10 || p.y - floor >= s.h - 3) continue
        if (s.cells.some((c) => Math.abs(p.x - c.x) <= 5 && Math.abs(p.z - c.z) <= 5)) {
          this.faults.push(`${when}: reach dot inside the ${s.h.toFixed(0)} cm surface`)
          return
        }
      }
    }
  }
}

@component
export class StandingScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    const lens = d.lens()
    const checks = new StandingChecks()
    for (const age of AGES) {
      if (lens.currentAge !== age) await d.pickAge(age)
      await sleep(3000)
      if (lens.mapNodes().length) await m.mapDrawn()
      const floorPrints = lens.trunkPrints().map((p) => p.getTransform().getWorldPosition())
      const onFurniture = lens.mapNodes().reduce((all: vec3[], n) => all.concat(n.prints.map((p) => p.obj.getTransform().getWorldPosition())), [])
      checks.prints("map " + age, floorPrints.concat(onFurniture))
    }

    const finger = new d.Finger()
    await d.pickAge(18)
    for (const spot of SPOTS[room.name]) {
      await d.hideAt(finger, spot)
      await waitUntil(() => lens.routeKind !== "looking", 10000, () => "an answer")
      await d.walkDone()
      const where = `check ${spot.x},${spot.h},${spot.z}`
      print(`[Tiptoe standing] ${where}: ${lens.routeKind}, ${lens.printCount} prints, ${lens.reachPoints().length} dots`)
      checks.prints(where, lens.printPositions())
      checks.reach(where, lens.reachPoints())
      await finger.trigger(await d.control("CheckButton"))
      await waitUntil(() => lens.phase === "map", 3000, () => "back to the map")
    }
    checks.faults.slice(0, 12).forEach((f) => print("[Tiptoe standing] " + f))
    print(`[Tiptoe standing] room=${room.name} faults=${checks.faults.length}`)
    expect(checks.faults.length, checks.faults.slice(0, 3).join("; ")).toBe(0)
  }
}
