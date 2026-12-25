import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_TRY_24} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 1. Before the pinch: no footprints, no slider. At 18 months no footprint reaches the box. */
@component
export class BeforePinchAnd18Scenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    expect(d.printObjects().length, "prints before the pinch").toBe(0)
    expect(d.sceneObject("SliderHost").enabled, "slider before the pinch").toBe(false)
    expect(d.sceneObject("TabHost").enabled, "age tab before the pinch").toBe(false)

    await d.pinchBox()
    expect(d.sceneObject("SliderHost").enabled, "slider after the pinch").toBe(true)
    expect(d.lens().currentAge).toBe(18)
    await d.walkDone()

    expect(d.lens().printCount, "prints at 18 months").toBeGreaterThan(0)
    expect(d.highestPrint(), "highest print stays on the chair").toBeLessThan(d.FLOOR + 47)
    expect(d.highestPrint(), "they do climb the chair").toBeGreaterThan(d.FLOOR + 44)
    expect(d.lens().handprintVisible, "handprint at 18 months").toBe(false)
    expect(d.lens().lineText).toBe(LINE_TRY_24)
  }
}
