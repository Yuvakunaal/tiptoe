import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {RULES, upLine} from "../Scripts/RouteLogic"
import {reachLine} from "../Scripts/MapView"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/**
 * Map 3: a change of age updates every "hands reach" height within 2 s and the map follows the step
 * rule; the whole panel stays in view. No surface in either room differs by age at 18 to 36 months:
 * the 48 cm step is a unit test.
 */
@component
export class MapAgeScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    await sleep(3000)
    expect(d.lens().panelInView(), "in view at 18 months").toBe(true)
    for (const age of [24, 36, 18] as const) {
      const before = getTime()
      await d.pickAge(age)
      await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
      const changed = getTime()
      await m.mapDrawn(4000)
      const nodes = d.lens().mapNodes()
      const done = Math.max(...nodes.map((n) => n.start)) + m.PRINTS_AFTER - changed
      print(`[Tiptoe map] ${room.name} ${age} months redrawn in ${done.toFixed(2)} s: ${nodes.length} surfaces`)
      expect(done <= 2, "redrawn after " + done.toFixed(2) + " s").toBe(true)
      const ids = (list: {id: number}[]) => list.map((n) => n.id).sort((a, b) => a - b).join()
      expect(ids(nodes), "the map follows the step rule at " + age).toBe(ids(m.expected()))
      // Every "hands reach" height is the new one.
      for (const n of nodes) {
        const s = d.lens().mapSurfaces().find((k) => k.id === n.id)!
        expect(n.start >= before, "drawn again").toBe(true)
        const up = Math.round(Math.max(0, n.climb.to.h - n.climb.from.h))
        expect(n.label.text).toBe(upLine(up, RULES[age].maxStep) + "\n" + reachLine(Math.round(s.h + RULES[age].reach)))
      }
      await sleep(1000)
      expect(d.lens().panelInView(), "in view at " + age + " months").toBe(true)
    }

  }
}
