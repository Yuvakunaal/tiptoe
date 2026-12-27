import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_FROM_FLOOR, LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 3: the written-down spot gives no route at 18 months and "Within reach from the floor" at 36. */
@component
export class AgeScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await d.hideAt(new d.Finger(), room.age)
    await d.walkDone()
    expect(d.lens().routeKind, "18 months").toBe("none")
    expect(d.lens().lineText).toBe(LINE_NO_ROUTE)
    expect(d.lens().printCount).toBe(0)
    expect(d.lens().handprintVisible).toBe(false)

    await d.pickAge(36)
    await waitUntil(() => d.lens().currentAge === 36, 2000, () => "36 months")
    expect(d.lens().routeKind, "36 months").toBe("floor")
    await d.walkDone()
    expect(d.lens().lineText).toBe(LINE_FROM_FLOOR)
    expect(d.lens().printCount).toBeGreaterThan(1)
    expect(d.lens().printSteps().every((s) => s.on === 0), "no climb is shown").toBe(true)
    expect(d.lens().handprintVisible).toBe(true)

    await d.pickAge(18)
    await waitUntil(() => d.lens().currentAge === 18, 2000, () => "18 months again")
    await waitUntil(() => d.lens().printCount === 0 && d.lens().lineText === LINE_NO_ROUTE, 2000, () => "rechecked")
  }
}
