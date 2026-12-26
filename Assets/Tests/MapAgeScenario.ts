import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {RULES} from "../Scripts/RouteLogic"
import {reachLine} from "../Scripts/MapView"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/**
 * Map 3: a change of age updates every "hands reach" height within 2 s and the map follows the step
 * rule; the age control covers no footprint or arc, stays put for a small turn and glides back after
 * a turn of more than 15 degrees. No surface in either room differs by age: the 48 cm step is a unit test.
 */
@component
export class MapAgeScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    await sleep(3000)
    expect(d.lens().panelCovers(), "covered at 18 months").toBe(0)
    for (const [knob, age] of [[0.5, 24], [1, 36], [0, 18]] as const) {
      const before = getTime()
      await d.slideTo(knob)
      await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
      const changed = getTime()
      await m.mapDrawn(4000)
      const nodes = d.lens().mapNodes()
      const done = Math.max(...nodes.map((n) => n.start)) + m.PRINTS_AFTER - changed
      print(`[Tiptoe map] ${room.name} ${age} months redrawn in ${done.toFixed(2)} s: ${nodes.length} surfaces`)
      expect(done <= 2, "redrawn after " + done.toFixed(2) + " s").toBe(true)
      const ids = (list: {id: number}[]) => list.map((n) => n.id).sort((a, b) => a - b).join()
      expect(ids(nodes), "the map follows the step rule at " + age).toBe(ids(m.expected()))
      // Every "hands reach" height is the new one, on the handprint and in its label.
      for (const n of nodes) {
        const s = d.lens().surfaceList().find((k) => k.id === n.id)!
        expect(n.start >= before, "drawn again").toBe(true)
        expect(Math.abs(n.top.y - n.foot.y - RULES[age].reach) < 0.1, "handprint height").toBe(true)
        expect(n.label.text).toBe(reachLine(Math.round(s.h + RULES[age].reach)))
      }
      await sleep(1000)
      expect(d.lens().panelCovers(), "covered at " + age + " months").toBe(0)
    }

    const camera = d.cameraObject().getTransform()
    const off = () => {
      const to = d.lens().panelPosition.sub(camera.getWorldPosition())
      const back = camera.getWorldRotation().multiplyVec3(vec3.forward())
      const a = new vec3(to.x, 0, to.z).normalize()
      const b = new vec3(-back.x, 0, -back.z).normalize()
      return Math.acos(Math.min(1, a.dot(b))) * MathUtils.RadToDeg
    }
    const below = () => {
      const to = d.lens().panelPosition.sub(camera.getWorldPosition())
      return Math.atan2(-to.y, Math.hypot(to.x, to.z)) * MathUtils.RadToDeg
    }
    await m.turning(async (turn) => {
      turn(0, -15)
      await sleep(1200)
      const stood = d.lens().panelPosition
      turn(10, -15)
      await sleep(1200)
      expect(d.lens().panelPosition.distance(stood) < 1, "stays put for a 10 degree turn").toBe(true)
      turn(30, -15)
      await sleep(1500)
      expect(d.lens().panelPosition.distance(stood) > 20, "follows a 30 degree turn").toBe(true)
      expect(off() < 4, "back in front, off by " + off().toFixed(0)).toBe(true)
      expect(d.lens().panelCovers(), "covered after gliding").toBe(0)
      print(`[Tiptoe map] control ${below().toFixed(0)} degrees below eye level after gliding`)
    })
  }
}
