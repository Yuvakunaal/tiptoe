import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_NEW_SPOT, LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 5: lift the item, put it back, then hide it somewhere nothing reaches. */
@component
export class HideAgainScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const finger = new d.Finger()
    await d.hideAt(finger, room.climb)
    await d.walkDone()
    const spot = d.lens().itemPosition!
    const ids = d.lens().routeIds.join()

    // Any other surface does nothing when pinched.
    await finger.pinchAt(d.world(room.nothingReaches))
    await sleep(500)
    expect(d.lens().itemPosition!.distance(spot), "item stays").toBeLessThan(1)

    await finger.trigger(await d.control("ItemTarget"))
    await waitUntil(() => d.lens().phase === "relocating", 2000, () => "lifted")
    expect(d.lens().lineText).toBe(LINE_NEW_SPOT)

    await finger.trigger(await d.control("ItemTarget"))
    await waitUntil(() => d.lens().phase === "hidden", 2000, () => "put back")
    expect(d.lens().itemPosition!.distance(spot)).toBeLessThan(1)
    expect(d.lens().lineText).toBe("")
    await d.walkDone()
    expect(d.lens().routeIds.join()).toBe(ids)

    await finger.trigger(await d.control("ItemTarget"))
    await waitUntil(() => d.lens().phase === "relocating", 2000, () => "lifted again")
    await finger.pinchAt(d.world(room.nothingReaches))
    await waitUntil(() => d.lens().lineText === LINE_NO_ROUTE, 2000, () => "no route")
    expect(d.lens().itemPosition!.distance(d.world(room.nothingReaches))).toBeLessThan(12)
    await sleep(800)
    expect(d.lens().printCount, "no partial climb").toBe(0)
    expect(d.lens().handprintVisible).toBe(false)
  }
}
