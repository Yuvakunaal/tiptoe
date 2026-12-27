import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"
import {dragBy} from "./PanelDriver"

/** Pinch and drag the empty background: it goes there, stays there, and returns after a turn. */
@component
export class PanelDragScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(3000)
    const lens = d.lens()
    const start = lens.panelPosition
    // Away from whichever limit it is nearer.
    const way = lens.panelAngles().pitch < 0 ? 1 : -1
    await dragBy("PanelBar", 0, 60 * way)
    const low = lens.panelPosition
    expect((low.y - start.y) * way > 3, "dragged " + (low.y - start.y).toFixed(1) + " cm up").toBe(true)
    const kept = lens.panelAngles()
    await sleep(2000)
    expect(lens.panelPosition.distance(low) < 0.5, "stays where it was put").toBe(true)

    // A button never starts a drag.
    await dragBy("Age24", 0, -60 * way)
    expect(lens.panelPosition.distance(low) < 0.5, "a button does not drag the panel").toBe(true)

    await m.turning(async (turn) => {
      turn(10, -15)
      await sleep(1200)
      expect(lens.panelPosition.distance(low) < 1, "stays for a 10 degree turn").toBe(true)
      turn(35, -15)
      await sleep(1800)
      expect(lens.panelPosition.distance(low) > 20, "glides back after a bigger turn").toBe(true)
      const now = lens.panelAngles()
      expect(Math.abs(now.yaw - kept.yaw) < 1.5 && Math.abs(now.pitch - kept.pitch) < 1.5, "to the same place in view").toBe(true)
    })
  }
}
