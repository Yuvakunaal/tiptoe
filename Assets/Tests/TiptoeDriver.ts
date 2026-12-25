// Shared helpers for the Tiptoe LEAF scenarios. Every action goes through the Lens's own Interactables.
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Tiptoe} from "../Scripts/Tiptoe"

export const FLOOR = -160
export const COUNTER_FRONT_D = 330

export function lens(): Tiptoe {
  return findSceneObjectByName("Tiptoe")!.getComponent(Tiptoe.getTypeName()) as Tiptoe
}

export function sceneObject(name: string): SceneObject {
  const found = findSceneObjectByName(name)
  expect(found !== undefined, "scene object missing: " + name).toBe(true)
  return found!
}

export async function target(name: string): Promise<Interactable> {
  await waitUntil(() => findInteractableByName(name, undefined, true) !== undefined, 5000, () => "interactable " + name)
  return findInteractableByName(name, undefined, true)!
}

/** A simulated right hand pinches the box. */
export async function pinchBox(): Promise<void> {
  const box = await target("PinchArea")
  await LeafHandInteractor.get("right").trigger(box)
}

export async function walkDone(timeoutMs: number = 9000): Promise<void> {
  await waitUntil(() => !lens().isWalking, timeoutMs, () => "route to finish walking")
}

/** Pinch the age slider, drag to the middle stop (24 months) and let go. */
export async function slideTo24(): Promise<void> {
  const target24 = await target("AgeSlider")
  const slider = target24.getSceneObject().getComponent(Slider.getTypeName()) as Slider
  const scripted = new DefaultLeafInteractor()
  scripted.eventTimeoutMs = 5000
  // Moves right a little each frame and stops once the knob reaches the middle, like a hand would.
  const perFrame = new vec3(0.6, 0, 0)
  const stop = target24.onDragUpdate.add(() => {
    if (slider.knobValue >= 0.45) perFrame.x = 0
  })
  try {
    await scripted.drag(target24, perFrame, 900)
  } finally {
    stop()
  }
}

/**
 * Drag a block along the floor and release. towardUser moves it as far as the Lens allows
 * (about 1 m from the counter); otherwise it goes back up to the counter.
 */
export async function dragBlock(host: string, towardUser: boolean): Promise<void> {
  const grab = sceneObject(host)
  let interactable: Interactable | undefined
  for (let i = 0; i < grab.getChildrenCount(); i++) {
    if (grab.getChild(i).name === "Grab") {
      interactable = grab.getChild(i).getComponent(Interactable.getTypeName()) as Interactable
    }
  }
  const scripted = new DefaultLeafInteractor()
  scripted.eventTimeoutMs = 5000
  await scripted.drag(interactable!, new vec3(0, 0, towardUser ? 6 : -6), 900)
}

/** Edge-to-edge distance between a block and the front of the counter. */
export function gapToCounter(host: string, depth: number): number {
  const z = sceneObject(host).getTransform().getWorldPosition().z
  return COUNTER_FRONT_D - (-z + depth / 2)
}

/** Prints currently in the scene, including ones still fading out. */
export function printObjects(): SceneObject[] {
  const root = sceneObject("Prints")
  const out: SceneObject[] = []
  for (let i = 0; i < root.getChildrenCount(); i++) {
    const child = root.getChild(i)
    if (child.name.indexOf("Print") === 0) out.push(child)
  }
  return out
}

export function highestPrint(): number {
  return Math.max(FLOOR, ...lens().printPositions().map((p) => p.y))
}

/** Common setup: pinch, let the 18-month climb finish, then move the slider to 24. */
export async function reach24(): Promise<void> {
  await pinchBox()
  await walkDone()
  await slideTo24()
  await waitUntil(() => lens().handprintVisible, 9000, () => "handprint at 24 months")
}

export function seconds(since: number): number {
  return getTime() - since
}
