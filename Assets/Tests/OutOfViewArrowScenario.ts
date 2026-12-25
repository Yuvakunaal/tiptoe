import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Extra: the arrow also covers the box, and prints that have already landed. */
@component
export class OutOfViewArrowScenario extends Scenario {
  async run(): Promise<void> {
    const camera = d.sceneObject("Camera Object")
    const tracking = camera.getComponent("Component.DeviceTracking")
    const transform = camera.getTransform()
    const forward = transform.getWorldRotation()
    const turn = (axis: vec3, angle: number) => transform.setWorldRotation(quat.angleAxis(angle, axis).multiply(forward))
    await sleep(1000)
    expect(d.lens().arrowVisible, "no arrow while everything is in view").toBe(false)
    tracking.enabled = false
    try {
      let taps = d.lens().tapCount
      turn(vec3.up(), Math.PI / 2)
      await waitUntil(() => d.lens().arrowVisible && d.lens().tapCount === taps + 1, 2000, () => "arrow to the box")
      transform.setWorldRotation(forward)
      await waitUntil(() => !d.lens().arrowVisible, 2000, () => "arrow gone")

      await d.pinchBox()
      await d.walkDone()
      expect(d.lens().arrowVisible).toBe(false)
      // Look up: the box stays in view, the floor prints drop out of it.
      taps = d.lens().tapCount
      turn(vec3.right(), 0.22)
      await waitUntil(() => d.lens().arrowVisible, 2000, () => "arrow to a landed print")
      await sleep(500)
      expect(d.lens().tapCount - taps, "one tap").toBe(1)
    } finally {
      transform.setWorldRotation(forward)
      tracking.enabled = true
    }
  }
}
