import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** The journey end to end: hide on the climb spot, pick another age, footprints walk to the item. */
@component
export class BasicFlowScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await d.hideAt(new d.Finger(), room.climb)
    await waitUntil(() => d.lens().printCount > 0, 2000, () => "first print")
    expect(d.lens().sliderVisible).toBe(true)
    await d.walkDone()
    await d.slideTo(0.5)
    await waitUntil(() => d.lens().currentAge === 24, 2000, () => "24 months")
    await waitUntil(() => d.lens().printCount > 0, 2000, () => "prints for 24 months")
    await d.walkDone()
    expect(d.lens().routeKind).toBe("climb")
    expect(d.lens().handprintVisible).toBe(true)
  }
}
