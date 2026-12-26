import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import * as d from "./TiptoeDriver"

/** 2, pinched early: no wait after the floor holds still, and the first answer is already right. */
@component
export class EarlyPinchScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const finger = new d.Finger()
    await d.checkMode(finger)
    const released = await finger.pinchAt(d.world(room.climb))
    await d.answerAndFirstPrint(released)
    expect(d.lens().routeKind, "first answer").toBe("climb")
    await d.walkDone()
    expect(d.lens().routeKind, "answer after the walk").toBe("climb")
    expect(d.lens().handprintVisible).toBe(true)
  }
}
