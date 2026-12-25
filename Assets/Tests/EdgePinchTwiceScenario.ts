import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Edge: pinching the box again changes nothing, during the walk or after it. */
@component
export class EdgePinchTwiceScenario extends Scenario {
  async run(): Promise<void> {
    await d.pinchBox()
    await sleep(900)
    await d.pinchBox()
    await d.expectClean("short", "second pinch mid-walk")
    const prints = d.lens().printCount
    const taps = d.lens().tapCount
    expect(taps, "one tap per print").toBe(prints)
    await d.pinchBox()
    await sleep(1500)
    expect(d.lens().printCount, "no new walk after a third pinch").toBe(prints)
    expect(d.lens().tapCount).toBe(taps)
    await d.slideTo24()
    await waitUntil(() => d.sceneObject("TabHost").enabled, 8000, () => "age tab")
    await d.pinchBox()
    await sleep(1500)
    expect(d.lens().currentAge).toBe(24)
    expect(d.sceneObject("SliderHost").enabled, "slider stays shrunk").toBe(false)
    await d.expectClean("route", "pinch with the slider shrunk")
  }
}
