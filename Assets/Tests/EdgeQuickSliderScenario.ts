import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Edge: age 18 to 36 and back to 18 without waiting for the walk. */
@component
export class EdgeQuickSliderScenario extends Scenario {
  async run(): Promise<void> {
    await d.pinchBox()
    await d.slideTo(1, 500)
    await waitUntil(() => d.lens().currentAge === 36, 1000, () => "36 months")
    await sleep(700)
    await d.slideTo(0, 500)
    await waitUntil(() => d.lens().currentAge === 18, 1000, () => "18 months")
    await d.expectClean("short", "back at 18")
    expect(d.lens().arcCount, "floor to chair only").toBe(1)
    expect(d.highestPrint()).toBeLessThan(d.FLOOR + 47)
  }
}
