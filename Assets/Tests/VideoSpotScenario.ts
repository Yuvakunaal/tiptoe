// Not a done criterion: checks the video spot and leaves the climb on screen for a capture.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {climbLine, LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

@component
export class VideoSpotScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await d.hideAt(new d.Finger(), room.video)
    await waitUntil(() => d.lens().routeKind !== "looking", 10000, () => "an answer")
    await d.walkDone()
    print("[Tiptoe video] 18 months: " + d.lens().routeKind + " '" + d.lens().lineText + "'")
    expect(d.lens().lineText).toBe(LINE_NO_ROUTE)
    for (const age of [24, 36] as const) {
      await d.pickAge(age)
      await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
      await d.walkDone()
      print("[Tiptoe video] " + age + " months: " + d.lens().routeKind + " '" + d.lens().lineText + "' surfaces " + d.lens().routeIds.join(">"))
    }
    expect(d.lens().routeKind, "36 months").toBe("climb")
    expect(d.lens().lineText).toBe(climbLine(d.lens().routeIds.length))
    expect(d.lens().arcCount).toBe(d.lens().routeIds.length)
    // Let a late glow finish: the Preview stops drawing when the scenario ends.
    d.hideBanner()
    await sleep(2500)
  }
}
