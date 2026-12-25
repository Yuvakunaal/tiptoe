import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 4. Toy box away too: within 2 s the old prints are gone and the no-route line shows. */
@component
export class BothAwayScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    await d.dragBlock("Chair", true)
    await waitUntil(() => d.lens().handprintVisible && d.lens().routeIds[0] === "toybox", 10000, () => "toy box route")
    const oldPrints = d.printObjects()
    await d.dragBlock("ToyBox", true)
    const released = getTime()

    expect(d.gapToCounter("ToyBox", 36), "toy box gap to the counter").toBeGreaterThan(30)
    await waitUntil(
      () => d.printObjects().length === 0 && d.lens().lineText === LINE_NO_ROUTE,
      2000,
      () => "old prints gone and no-route line within 2 s"
    )
    print("[Tiptoe] no-route settled after release: " + d.seconds(released).toFixed(2) + " s")
    expect(oldPrints.length).toBeGreaterThan(0)
    expect(d.lens().handprintVisible).toBe(false)
    await sleep(1500)
    expect(d.printObjects().length, "no new prints").toBe(0)
  }
}
