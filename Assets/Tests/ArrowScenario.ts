import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** 4, out of view: after a move, an arrow and a tap point to the new route and the prints wait. */
@component
export class ArrowScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    const finger = new d.Finger()
    await d.hideAt(finger, room.arrow)
    await d.walkDone()
    const moved = d.lens().routeIds[0]
    await finger.trigger((await d.stepTarget(d.printOn(moved)))!)
    const button = await d.control("MoveButton")

    const camera = d.cameraObject()
    const tracking = camera.getComponent("Component.DeviceTracking")
    const forward = camera.getTransform().getWorldRotation()
    // Stand-in for turning the head: pause tracking and turn the camera around.
    tracking.enabled = false
    try {
      camera.getTransform().setWorldRotation(quat.angleAxis(Math.PI, vec3.up()).multiply(forward))
      const taps = d.lens().tapCount
      await finger.trigger(button)
      await waitUntil(() => d.lens().arrowVisible && d.lens().tapCount > taps, 2000, () => "arrow and tap")
      await sleep(1500)
      expect(d.lens().routeKind, "there is still a way after the move").not.toBe("none")
      print("[Tiptoe test] after the move: " + d.lens().routeKind)
      // No print lands behind the user.
      expect(d.lens().printCount, "footprints wait while out of view").toBe(0)
      camera.getTransform().setWorldRotation(forward)
      await waitUntil(() => d.lens().printCount > 0, 1000, () => "print once looking")
      expect(d.lens().arrowVisible).toBe(false)
    } finally {
      camera.getTransform().setWorldRotation(forward)
      tracking.enabled = true
    }
  }
}
