import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"
import {dragBy} from "./PanelDriver"

/** Dragged far past each edge, the centre stays within 5 and 10 degrees and the whole panel in view. */
@component
export class PanelClampScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(3000)
    for (const [name, right, up] of [["left", -120, 0], ["right", 120, 0], ["top", 0, 120], ["bottom", 0, -120]] as const) {
      await dragBy("PanelBar", right, up)
      const at = d.lens().panelAngles()
      print(`[Tiptoe panel] dragged ${name}: yaw ${at.yaw.toFixed(1)} pitch ${at.pitch.toFixed(1)}`)
      expect(Math.abs(at.yaw) <= 5.1, name + ": sideways " + at.yaw.toFixed(1)).toBe(true)
      expect(Math.abs(at.pitch) <= 10.1, name + ": up or down " + at.pitch.toFixed(1)).toBe(true)
      expect(d.lens().panelInView(), name + ": the whole panel in view").toBe(true)
      // It did go towards that edge.
      const towards = right ? at.yaw * Math.sign(right) : at.pitch * Math.sign(up)
      expect(towards > 1, name + ": moved that way").toBe(true)
    }
  }
}
