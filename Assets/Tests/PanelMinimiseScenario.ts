import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** The minus leaves a gear with the answer under it; the gear brings the panel back where it was. */
@component
export class PanelMinimiseScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(3000)
    const lens = d.lens()
    const finger = new d.Finger()
    const at = lens.panelPosition
    await finger.trigger(await d.control("Minimise"))
    await sleep(600)
    expect(lens.panelMinimised).toBe(true)
    expect(lens.smallLine, "the answer in one line").toBe(lens.lineText.split("\n").join(" "))
    expect(findSceneObjectOff("Full"), "the panel is gone").toBe(true)

    await finger.trigger(await d.control("Gear"))
    await waitUntil(() => !lens.panelMinimised, 2000, () => "restored")
    await sleep(600)
    expect(lens.panelPosition.distance(at) < 0.5, "back in the same place").toBe(true)
    expect(findSceneObjectOff("Mini"), "the gear is gone").toBe(true)
  }
}

function findSceneObjectOff(name: string): boolean {
  const panel = d.lens().getSceneObject().children.find((o) => o.name === "Panel")!
  return !panel.children.find((o) => o.name === name)!.enabled
}
