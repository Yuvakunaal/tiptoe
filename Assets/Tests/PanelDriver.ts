// Dragging the panel as a hand would, by its empty background.
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Drags what is pinched by this far (cm), along the view's own right and up. */
export async function dragBy(name: string, right: number, up: number): Promise<void> {
  const interactable = await d.control(name)
  const rotation = d.cameraObject().getTransform().getWorldRotation()
  const move = rotation.multiplyVec3(new vec3(right, up, 0))
  const finger = new d.Finger()
  const frames = 30
  await finger.drag(interactable, move.uniformScale(1 / frames), 900)
  await sleep(600)
}
