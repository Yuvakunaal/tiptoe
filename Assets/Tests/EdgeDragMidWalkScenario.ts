import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Edge: the chair is dragged away while prints are still appearing, on the floor and then on the chair. */
@component
export class EdgeDragMidWalkScenario extends Scenario {
  async run(): Promise<void> {
    await d.pinchBox()
    await d.walkDone()
    await d.slideTo24()
    await waitUntil(() => d.lens().printCount >= 2, 3000, () => "walk started")
    expect(d.lens().isWalking).toBe(true)
    await d.dragBlock("Chair", true)
    await d.expectClean("route", "dragged during the floor prints")
    expect(d.lens().routeIds.join(">")).toBe("toybox>counter")
    await d.dragBlock("Chair", false)
    await d.expectClean("route", "chair back")
    // Force a fresh walk over the chair, then pull it away once a print is on it.
    await d.dragBlock("ToyBox", true)
    await sleep(500)
    await d.slideTo(1)
    await waitUntil(() => d.lens().printsOn("chair") > 0, 5000, () => "print on the chair")
    expect(d.lens().isWalking).toBe(true)
    await d.dragBlock("Chair", true)
    await d.expectClean("none", "dragged during the chair prints")
    expect(d.lens().printsOn("chair")).toBe(0)
  }
}
