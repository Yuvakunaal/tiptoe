import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_MOVED, LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 4: move a step away and the route updates within 2 s; pinching the dimmed surface restores one. */
@component
export class MoveRestoreScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const finger = new d.Finger()
    await d.hideAt(finger, room.climb)
    await d.walkDone()
    expect(d.lens().routeKind).toBe("climb")
    const moved = d.lens().routeIds[0]

    // The surface holding the item can't be moved away: its prints are not pinchable.
    for (let i = 0; i < d.lens().printCount; i++) {
      const s = d.lens().surfaceList().find((k) => k.id === d.lens().printSteps()[i].on)
      if (s && Math.abs(s.h - room.climb.h) <= 5) expect((await d.stepTarget(i)) === undefined).toBe(true)
    }

    await finger.trigger((await d.stepTarget(d.printOn(moved)))!)
    await finger.trigger(await d.control("MoveButton"))
    let released = getTime()
    await waitUntil(
      () => d.lens().routeIds.indexOf(moved) < 0 && (d.lens().printCount > 0 || d.lens().lineText === LINE_NO_ROUTE),
      2000,
      () => "route update"
    )
    print("[Tiptoe test] updated " + (getTime() - released).toFixed(2) + " s after release: " + d.lens().routeKind)
    expect(d.lens().surfaceList().find((s) => s.id === moved)!.moved).toBe(true)
    const outline = findSceneObjectByName("Moved" + moved)!
    expect(outline.getChild(0).getComponent("Component.Text").text).toBe(LINE_MOVED)
    await d.walkDone()
    expect(d.lens().printSteps().every((s) => s.on !== moved), "no prints on the moved surface").toBe(true)

    await finger.trigger(await d.control("MovedTarget" + moved))
    released = getTime()
    await waitUntil(() => d.lens().routeKind === "climb" && d.lens().printCount > 0, 2000, () => "route back")
    print("[Tiptoe test] route back " + (getTime() - released).toFixed(2) + " s after release")
    expect(d.lens().surfaceList().find((s) => s.id === moved)!.moved).toBe(false)
    await d.walkDone()
    expect(d.lens().handprintVisible).toBe(true)
  }
}
