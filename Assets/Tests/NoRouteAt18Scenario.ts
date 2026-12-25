import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** Extra: with no route at 18 or 24 months, the Lens never says "Now try 24 months". */
@component
export class NoRouteAt18Scenario extends Scenario {
  async run(): Promise<void> {
    await d.pinchBox()
    await d.walkDone()
    await d.dragBlock("Chair", true)
    await d.dragBlock("ToyBox", true)
    await waitUntil(() => d.lens().lineText === LINE_NO_ROUTE, 3000, () => "no-route line at 18 months")
    await sleep(2000)
    expect(d.lens().currentAge).toBe(18)
    expect(d.lens().lineText).toBe(LINE_NO_ROUTE)
    expect(d.printObjects().length, "no partial climb").toBe(0)
  }
}
