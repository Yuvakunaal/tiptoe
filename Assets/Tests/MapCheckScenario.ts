import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {climbLine, LINE_NEW_SPOT, LINE_NO_ROUTE, LINE_PINCH} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Map 5: from the map, check one item (answer, age answer, hide again), then return to the map. */
@component
export class MapCheckScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    // Footprints walk on only while you look where the next one goes: tilt down to the floor.
    const watchWalk = () =>
      m.turning(async (turn) => {
        turn(0, -15)
        await d.walkDone()
      })
    // Long enough for a small patch of the tabletop to be joined to the rest of it.
    await m.steady(60000, 12)
    const lens = d.lens()
    const mapped = lens.mapNodes().map((n) => n.id).sort().join()
    print("[Tiptoe map] before the check: " + m.describe())
    const finger = new d.Finger()

    await d.checkMode(finger)
    await sleep(800)
    expect(lens.mapNodes().length, "the map hides").toBe(0)
    // Only the floor tree's holder stays, and it is empty.
    expect(findSceneObjectByName("ClimbMap")!.children.filter((o) => o.name !== "Trunk").length).toBe(0)
    expect(findSceneObjectByName("Trunk")!.getChildrenCount(), "no floor footprints of the map left").toBe(0)
    expect(lens.lineText).toBe(LINE_PINCH)
    expect(lens.sliderVisible, "age control still there").toBe(true)

    const released = await d.hideAt(finger, room.climb)
    await d.answerAndFirstPrint(released)
    await watchWalk()
    expect(lens.routeKind).toBe("climb")
    expect(lens.lineText).toBe(climbLine(lens.routeIds.length))
    expect(lens.handprintVisible).toBe(true)
    await d.panelClear("climb")

    await finger.trigger(await d.control("ItemTarget"))
    await waitUntil(() => lens.phase === "relocating", 2000, () => "lifted")
    expect(lens.lineText).toBe(LINE_NEW_SPOT)
    // The age answer: nothing reaches this spot at 18 months, a climb does at 36.
    // The spot must be in view, or the scan has no answer for it (camera pose: devpost/test-spots.md).
    await finger.pinchAt(d.world(room.video))
    await waitUntil(() => lens.phase === "hidden", 2000, () => "hidden again")
    await waitUntil(
      () => lens.lineText === LINE_NO_ROUTE,
      10000,
      () => `no route at 18 months; got ${lens.phase}, ${lens.routeKind}, "${lens.lineText}"`
    )
    await d.panelClear("no route")
    await d.pickAge(36)
    await waitUntil(() => lens.currentAge === 36 && lens.routeKind === "climb", 2000, () => "a climb at 36")
    await watchWalk()

    await finger.trigger(await d.control("CheckButton"))
    await waitUntil(() => lens.phase === "map", 2000, () => "back to the map")
    await m.mapDrawn()
    await m.steady()
    expect(lens.currentAge, "the age stays").toBe(36)
    print("[Tiptoe map] back from the check: " + m.describe())
    print("[Tiptoe map] scanned now: " + lens.surfaceList().map((k) => `#${k.id} ${Math.round(k.h)}cm x${k.cells.length} moved=${k.moved}`).join("; "))
    expect(lens.mapNodes().map((n) => n.id).sort().join(), "the same surfaces").toBe(mapped)
    expect(lens.printCount).toBe(0)
    expect(findSceneObjectByName("Item")!.enabled).toBe(false)
  }
}
