import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** 2. Release at 24 months: first print within 1 s, handprint within 8 s. */
@component
export class SliderTo24Scenario extends Scenario {
  async run(): Promise<void> {
    await d.pinchBox()
    await d.walkDone()
    const before = d.lens().tapCount
    await d.slideTo24()
    const released = getTime()

    await waitUntil(() => d.lens().currentAge === 24 && d.lens().printCount > 0, 1000, () => "first print within 1 s")
    print("[Tiptoe] first print after release: " + d.seconds(released).toFixed(2) + " s")
    await waitUntil(() => d.lens().handprintVisible, 8000 - d.seconds(released) * 1000, () => "handprint within 8 s")
    print("[Tiptoe] handprint after release: " + d.seconds(released).toFixed(2) + " s")

    expect(d.lens().tapCount, "a tap per print").toBeGreaterThan(before)
    expect(d.highestPrint(), "prints on the counter").toBeGreaterThan(d.FLOOR + 94)
    expect(d.lens().routeIds.join(">")).toBe("chair>counter")

    // The slider shrinks to the age tab 3 s after letting go.
    await waitUntil(() => d.sceneObject("TabHost").enabled, 5000, () => "age tab")
    expect(d.sceneObject("SliderHost").enabled).toBe(false)
  }
}
