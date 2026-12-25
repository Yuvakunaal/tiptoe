import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** 2: first print within 1 s, prints go up real surfaces, handprint on the item. */
@component
export class ClimbScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const released = await d.hideAt(new d.Finger(), room.climb)
    await waitUntil(() => d.lens().printCount > 0, 2000, () => "first print")
    const first = getTime() - released
    print("[Tiptoe test] first print " + first.toFixed(2) + " s after release")
    expect(first <= 1, "first print " + first.toFixed(2) + " s after release").toBe(true)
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
    expect(lens.lineText).toBe("")
  }
}
