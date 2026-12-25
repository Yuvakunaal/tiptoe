import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 5. Putting the chair back brings a route back. */
@component
export class ChairBackScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    await d.dragBlock("Chair", true)
    await waitUntil(() => d.lens().routeIds[0] === "toybox", 3000, () => "toy box route")
    await d.dragBlock("ToyBox", true)
    await waitUntil(() => d.lens().lineText === LINE_NO_ROUTE, 3000, () => "no route")
    await d.dragBlock("Chair", false)
    const released = getTime()

    expect(d.gapToCounter("Chair", 38), "chair is back by the counter").toBeLessThan(30)
    await waitUntil(() => d.lens().handprintVisible, 8000, () => "route back to the box")
    print("[Tiptoe] route back after release: " + d.seconds(released).toFixed(2) + " s")
    expect(d.lens().routeIds.join(">")).toBe("chair>counter")
    expect(d.lens().lineText).toBe("")
  }
}
