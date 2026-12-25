import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** 3, out of view: arrow and tap within 2 s; the first print lands within 1 s of looking there. */
@component
export class ChairAwayOutOfViewScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    const camera = d.sceneObject("Camera Object")
    const tracking = camera.getComponent("Component.DeviceTracking")
    const transform = camera.getTransform()
    const forward = transform.getWorldRotation()
    // Stand-in for turning the head: pause tracking and turn the camera a quarter turn.
    tracking.enabled = false
    try {
      await d.dragBlock("Chair", true)
      transform.setWorldRotation(quat.angleAxis(Math.PI / 2, vec3.up()).multiply(forward))
      const released = getTime()
      const taps = d.lens().tapCount

      await waitUntil(() => d.lens().arrowVisible && d.lens().tapCount > taps, 2000, () => "arrow and tap within 2 s")
      await sleep(2500)
      expect(d.lens().printCount, "footprints wait while out of view").toBe(0)
      expect(d.lens().arrowVisible).toBe(true)
      expect(d.seconds(released)).toBeGreaterThan(2)

      transform.setWorldRotation(forward)
      const looked = getTime()
      await waitUntil(() => d.lens().printCount > 0, 1000, () => "first print within 1 s of looking")
      print("[Tiptoe] first print after looking: " + d.seconds(looked).toFixed(2) + " s")
      expect(d.lens().arrowVisible, "arrow goes once it is in view").toBe(false)
    } finally {
      transform.setWorldRotation(forward)
      tracking.enabled = true
    }
  }
}
