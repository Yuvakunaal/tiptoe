import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** 3. Release the chair more than 30 cm from the counter: toy box route within 2 s. */
@component
export class ChairAwayScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    const oldPrints = d.printObjects()
    await d.dragBlock("Chair", true)
    const released = getTime()

    expect(d.gapToCounter("Chair", 38), "chair gap to the counter").toBeGreaterThan(30)
    await waitUntil(() => d.lens().printCount > 0 && d.lens().routeIds[0] === "toybox", 2000, () => "toy box route within 2 s")
    print("[Tiptoe] toy box route first print after release: " + d.seconds(released).toFixed(2) + " s")
    expect(oldPrints.filter((o) => !isNull(o)).length, "old prints are gone").toBe(0)
    expect(d.lens().routeIds.join(">")).toBe("toybox>counter")
    await waitUntil(() => d.lens().handprintVisible, 8000, () => "handprint via the toy box")
  }
}
