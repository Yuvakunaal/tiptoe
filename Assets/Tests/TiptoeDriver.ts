// Shared helpers for the Tiptoe LEAF scenarios. Every action goes through the Lens's own Interactables.
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_NO_ROUTE, LINE_TRY_24, Tiptoe} from "../Scripts/Tiptoe"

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

/** Pinch the age slider, drag to a stop (knob 0, 0.5 or 1) and let go. Reopens the slider from the tab first. */
export async function slideTo(knob: number, durationMs: number = 900): Promise<void> {
  if (sceneObject("TabHost").enabled) {
    await LeafHandInteractor.get("right").trigger(await target("AgeTab"))
    await waitUntil(() => sceneObject("SliderHost").enabled, 2000, () => "slider reopened")
  }
  const interactable = await target("AgeSlider")
  const slider = interactable.getSceneObject().getComponent(Slider.getTypeName()) as Slider
  const scripted = new DefaultLeafInteractor()
  scripted.eventTimeoutMs = 5000
  const right = knob > slider.knobValue
  // Moves a little each frame and stops once the knob reaches the stop, like a hand would.
  const step = Math.abs(knob - slider.knobValue) > 0.75 ? 1.5 : 0.6
  const perFrame = new vec3(right ? step : -step, 0, 0)
  const stop = interactable.onDragUpdate.add(() => {
    if (right ? slider.knobValue >= knob - 0.05 : slider.knobValue <= knob + 0.05) perFrame.x = 0
  })
  try {
    await scripted.drag(interactable, perFrame, durationMs)
  } finally {
    stop()
  }
}

export async function slideTo24(): Promise<void> {
  await slideTo(0.5)
}

/** Drag a block by a per-frame offset and release. */
export async function dragBlockBy(host: string, perFrame: vec3): Promise<void> {
  const grab = sceneObject(host)
  let interactable: Interactable | undefined
  for (let i = 0; i < grab.getChildrenCount(); i++) {
    if (grab.getChild(i).name === "Grab") {
      interactable = grab.getChild(i).getComponent(Interactable.getTypeName()) as Interactable
    }
  }
  const scripted = new DefaultLeafInteractor()
  scripted.eventTimeoutMs = 5000
  await scripted.drag(interactable!, perFrame, 900)
}

/**
 * Once the walk and any fade are over: nothing in the scene but the current route, and the right
 * line, handprint and arrow for it. "route" = reaches the box, "short" = 18 month climb, "none".
 */
export async function expectClean(kind: "route" | "short" | "none", when: string): Promise<void> {
  await walkDone()
  await sleep(2200)
  const tiptoe = lens()
  const root = sceneObject("Prints")
  expect(printObjects().length, when + ": print objects").toBe(tiptoe.printCount)
  expect(root.getChildrenCount(), when + ": prints and arcs").toBe(tiptoe.printCount + tiptoe.arcCount)
  expect(tiptoe.printCount > 0, when + ": has prints").toBe(kind !== "none")
  if (kind === "none") expect(tiptoe.arcCount, when + ": arcs").toBe(0)
  expect(tiptoe.handprintVisible, when + ": handprint").toBe(kind === "route")
  const line = kind === "route" ? "" : kind === "short" ? LINE_TRY_24 : LINE_NO_ROUTE
  expect(tiptoe.lineText, when + ": line").toBe(line)
  expect(tiptoe.arrowVisible, when + ": arrow").toBe(false)
  expect(sceneObject("PromptLine").enabled, when + ": pinch prompt").toBe(false)
  for (let i = 0; i < 4; i++) {
    const audio = sceneObject("Tap" + i).getComponent("Component.AudioComponent")
    expect(audio.isPlaying(), when + ": sound still playing").toBe(false)
  }
}

/**
 * Drag a block along the floor and release. towardUser moves it as far as the Lens allows
 * (about 1 m from the counter); otherwise it goes back up to the counter.
 */
export async function dragBlock(host: string, towardUser: boolean): Promise<void> {
  await dragBlockBy(host, new vec3(0, 0, towardUser ? 6 : -6))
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
