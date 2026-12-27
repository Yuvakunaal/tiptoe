import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {AGES, nothingLine} from "../Scripts/RouteLogic"
import {shortAnswer} from "../Scripts/Panel"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** The minus leaves a gear in the same corner with the short answer under it and nothing behind them. */
@component
export class PanelMinimiseScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(3000)
    const lens = d.lens()
    const finger = new d.Finger()
    const corner = lens.panelCorner().add(vec3.zero())
    const faults: string[] = []
    for (const age of AGES) {
      if (lens.currentAge !== age) await d.pickAge(age)
      await waitUntil(() => lens.currentAge === age, 2000, () => age + " months")
      await sleep(3000)
      if (lens.mapNodes().length) await m.mapDrawn()
      else expect(lens.lineText).toBe(nothingLine(age))

      await finger.trigger(await d.control("Minimise"))
      await sleep(1500)
      expect(lens.panelMinimised).toBe(true)
      expect(off("Full"), "the panel is gone").toBe(true)
      expect(lens.smallLine, "the short answer").toBe(shortAnswer(lens.lineText))
      expect(lens.panelCorner().distance(corner) < 0.2, "the same corner").toBe(true)
      expect(lens.panelSize().x >= 5, "a gear 5 cm across").toBe(true)
      expect(lens.panelInView(), "the gear and answer in view").toBe(true)
      const behind = lens.panelCovers()
      print(`[Tiptoe panel] gear at ${age}: ${behind} behind it, "${lens.smallLine}"`)
      if (behind) faults.push(age + " months: " + behind)

      await finger.trigger(await d.control("Gear"))
      await waitUntil(() => !lens.panelMinimised, 2000, () => "restored")
      await sleep(600)
      expect(lens.panelCorner().distance(corner) < 0.2, "back in the same place").toBe(true)
      expect(off("Mini"), "the gear is gone").toBe(true)
    }
    expect(faults.join("; "), "footprints, badges or labels behind the gear").toBe("")
  }
}

function off(name: string): boolean {
  const panel = d.lens().getSceneObject().children.find((o) => o.name === "Panel")!
  return !panel.children.find((o) => o.name === name)!.enabled
}
