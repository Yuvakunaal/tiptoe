import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {climbLine} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 2: a print or "Looking..." within 1 s, then a print within 1 s of the scan settling. */
@component
export class ClimbScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const released = await d.hideAt(new d.Finger(), room.climb)
    await d.answerAndFirstPrint(released)
    expect(d.lens().sliderVisible).toBe(true)
    expect(d.lens().currentAge).toBe(18)

    await d.walkDone()
    const lens = d.lens()
    expect(lens.routeKind).toBe("climb")
    d.expectPrintsOnRealSurfaces()
    const steps = lens.printSteps()
    expect(steps[0].on, "starts on the floor").toBe(0)
    expect(Math.max(...steps.map((s) => s.h)), "goes up").toBeGreaterThan(30)
    print("[Tiptoe test] climbed " + steps.map((s) => Math.round(s.h)).filter((h, i, a) => h !== a[i - 1]).join(" > ") + " cm")
    expect(lens.handprintVisible).toBe(true)
    const levels = lens.routeIds.length
    expect(lens.lineText).toBe(climbLine(levels))
    expect(lens.arcCount, "an arc for every level").toBe(levels)
    expect(lens.climbHandCount, "two hands for every level").toBe(2 * levels)
    for (const rise of lens.arcRises()) expect(rise <= 15, "arc rises " + rise.toFixed(1) + " cm").toBe(true)
    const reach = lens.reachPoints()
    const feet = lens.printPositions()
    expect(reach[0].distance(feet[feet.length - 1]) < 1, "dotted line starts at the last footprint").toBe(true)
    expect(reach[reach.length - 1].distance(lens.itemPosition!) < 1, "dotted line ends on the item").toBe(true)
  }
}
