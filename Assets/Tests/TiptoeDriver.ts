// Shared helpers for the Tiptoe LEAF scenarios.
// Before a run, set the preview camera to the room's pose in devpost/test-spots.md.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_LOOKING, SurfaceInfo, Tiptoe} from "../Scripts/Tiptoe"

/** A test spot: x and z in the world, h in cm above the floor. */
export type Spot = {x: number; h: number; z: number}

export type Room = {
  name: "Colorful Home" | "Sunlit Room"
  /** Level surfaces that must be found from the start pose: height above the floor, and a point on each. */
  surfaces: {h: number; x: number; z: number}[]
  climb: Spot
  /** Where the screenshot scenarios hide the item: on the dining table, or above the sideboard. */
  shot: Spot
  /** No route at 18 months, within reach from the floor at 36. */
  age: Spot
  nothingReaches: Spot
  /** For the video: no route at 18 months, a climb at 36. */
  video: Spot
  /** A spot that still has a route after its first step is moved away (out-of-view arrow). */
  arrow: Spot
  /**
   * A surface two climbs up, and where to stand (cm from the start) and look (degrees left, degrees
   * down as negative) to scan it.
   */
  second: Spot & {walkX: number; walkZ: number; yaw: number; pitch: number}
}

const COLORFUL: Room = {
  name: "Colorful Home",
  surfaces: [
    {h: 37, x: 0, z: -285},
    {h: 73, x: -55, z: -350},
  ],
  climb: {x: -67, h: 73, z: -359},
  shot: {x: -35, h: 73, z: -340},
  age: {x: 2, h: 103, z: -618},
  nothingReaches: {x: 0, h: 155, z: -621},
  video: {x: -54, h: 178, z: -346},
  arrow: {x: -67, h: 73, z: -359},
  second: {x: -55, h: 73, z: -350, walkX: 0, walkZ: 0, yaw: 0, pitch: -20},
}

const SUNLIT: Room = {
  name: "Sunlit Room",
  surfaces: [
    {h: 34, x: 0, z: -295},
    {h: 37, x: 25, z: -465},
  ],
  climb: {x: 0, h: 123, z: -500},
  shot: {x: 0, h: 123, z: -500},
  age: {x: -271, h: 103, z: -280},
  nothingReaches: {x: 0, h: 172, z: -503},
  video: {x: 20, h: 140, z: -500},
  arrow: {x: 25, h: 80, z: -500},
  second: {x: 125, h: 62, z: -485, walkX: 100, walkZ: -250, yaw: -6, pitch: -28},
}

export function lens(): Tiptoe {
  return findSceneObjectByName("Tiptoe")!.getComponent(Tiptoe.getTypeName()) as Tiptoe
}

export function cameraObject(): SceneObject {
  return findSceneObjectByName("Camera Object")!
}

/** The floor tells the rooms apart: the eye is about 135 cm up in Colorful Home, 179 in Sunlit Room. */
export async function room(): Promise<Room> {
  await waitUntil(() => lens().phase !== "looking", 8000, () => "floor and one other surface")
  // The first floor can be a low table: wait until it stays put before telling the rooms apart.
  let last = lens().floorHeight!
  let since = getTime()
  await waitUntil(
    () => {
      if (Math.abs(lens().floorHeight! - last) > 3) {
        last = lens().floorHeight!
        since = getTime()
      }
      return getTime() - since >= 1
    },
    8000,
    () => "a steady floor"
  )
  const found = lens().floorHeight! < -157 ? SUNLIT : COLORFUL
  print("[Tiptoe test] room=" + found.name + " floorY=" + lens().floorHeight!.toFixed(1))
  return found
}

export function world(spot: Spot): vec3 {
  return new vec3(spot.x, lens().floorHeight! + spot.h, spot.z)
}

/** A scripted SIK interactor that pinches bare surfaces and controls alike. */
export class Finger extends DefaultLeafInteractor {
  constructor() {
    super("TiptoeFinger")
    this.eventTimeoutMs = 5000
  }

  /** Aim from the eye at a point with no control there, pinch and release. Returns the release time. */
  async pinchAt(point: vec3): Promise<number> {
    this.startPoint = cameraObject().getTransform().getWorldPosition()
    this.endPoint = point
    await frames(2)
    this.startSelecting()
    await frames(3)
    this.stopSelecting()
    const released = getTime()
    await frames(2)
    return released
  }
}

export async function frames(n: number): Promise<void> {
  const until = getFrame() + n
  await waitUntil(() => getFrame() >= until, 4000, () => "frames")
}

let frame = 0
let frameEvent: SceneEvent | null = null
function getFrame(): number {
  if (!frameEvent) {
    frameEvent = lens().createEvent("UpdateEvent")
    frameEvent.bind(() => frame++)
  }
  return frame
}

export async function control(name: string): Promise<Interactable> {
  await waitUntil(() => findInteractableByName(name, undefined, true) !== undefined, 5000, () => "control " + name)
  return findInteractableByName(name, undefined, true)!
}

/**
 * Criterion 2: within 1 s of the pinch there is a print or "Looking...", and once the scan has
 * settled (the Lens gives its answer) the first print follows within 1 s.
 */
export async function answerAndFirstPrint(released: number): Promise<void> {
  await waitUntil(() => lens().printCount > 0 || lens().lineText === LINE_LOOKING, 2000, () => "a print or Looking")
  const shown = getTime() - released
  const looking = lens().printCount === 0
  print("[Tiptoe test] " + (looking ? "Looking..." : "first print") + " " + shown.toFixed(2) + " s after release")
  expect(shown <= 1, "nothing shown until " + shown.toFixed(2) + " s after release").toBe(true)
  if (!looking) return
  await waitUntil(() => lens().routeKind !== "looking", 10000, () => "the scan to settle")
  const settled = lens().answeredAt
  print("[Tiptoe test] scan settled " + (settled - released).toFixed(2) + " s after release")
  await waitUntil(() => lens().printCount > 0, 2000, () => "first print")
  const first = getTime() - settled
  print("[Tiptoe test] first print " + first.toFixed(2) + " s after the scan settled")
  expect(first <= 1, "first print " + first.toFixed(2) + " s after the scan settled").toBe(true)
}

export async function walkDone(timeoutMs: number = 25000): Promise<void> {
  await waitUntil(() => !lens().isWalking, timeoutMs, () => "route to finish walking")
}

/** From the climb map, press "Check an item". */
export async function checkMode(finger: Finger): Promise<void> {
  if (lens().phase !== "map") return
  await finger.trigger(await control("CheckButton"))
  await waitUntil(() => lens().phase === "ready", 2000, () => "check an item")
}

/** Wait for the scan to settle, then hide on a spot and check the item is there. */
export async function hideAt(finger: Finger, spot: Spot): Promise<number> {
  await sleep(2000)
  await checkMode(finger)
  const released = await finger.pinchAt(world(spot))
  await waitUntil(() => lens().phase === "hidden", 2000, () => "item hidden")
  const off = lens().itemPosition!.distance(world(spot))
  expect(off < 12, "item is " + off.toFixed(0) + " cm from the written-down spot").toBe(true)
  return released
}

/** Drag the age slider to a stop: 0, 0.5 or 1. */
export async function slideTo(knob: number): Promise<void> {
  const interactable = await control("AgeSlider")
  const slider = interactable.getSceneObject().getComponent(Slider.getTypeName()) as Slider
  await still(interactable.getSceneObject())
  const scripted = new DefaultLeafInteractor()
  scripted.eventTimeoutMs = 5000
  const right = knob > slider.knobValue
  const step = Math.abs(knob - slider.knobValue) > 0.75 ? 1.5 : 0.6
  // The slider faces the viewer, so drag along its own x axis.
  const axis = interactable.getSceneObject().getTransform().right.normalize()
  // The control is drawn larger the further off it is.
  const scale = interactable.getSceneObject().getTransform().getWorldScale().x
  const perFrame = axis.uniformScale((right ? step : -step) * scale)
  const stop = interactable.onDragUpdate.add(() => {
    if (right ? slider.knobValue >= knob - 0.05 : slider.knobValue <= knob + 0.05) {
      perFrame.x = perFrame.y = perFrame.z = 0
    }
  })
  try {
    await scripted.drag(interactable, perFrame, 900)
  } finally {
    stop()
  }
}

/**
 * Waits until something has stopped moving. LEAF's scripted drag measures from the control's own
 * position, so a control still gliding would add its travel to the drag. A real drag does not.
 */
async function still(obj: SceneObject): Promise<void> {
  let last = obj.getTransform().getWorldPosition()
  let since = getTime()
  await waitUntil(
    () => {
      const now = obj.getTransform().getWorldPosition()
      if (now.distance(last) > 0.2) since = getTime()
      last = now
      return getTime() - since >= 0.5
    },
    5000,
    () => obj.name + " to stop moving"
  )
}

export function surfaceAt(x: number, z: number, h: number): SurfaceInfo | undefined {
  return lens()
    .surfaceList()
    .find((s) => Math.abs(s.h - h) <= 5 && s.cells.some((c) => Math.abs(c.x - x) <= 15 && Math.abs(c.z - z) <= 15))
}

/** Index of a print on the given surface. */
export function printOn(id: number): number {
  return lens().printSteps().findIndex((s) => s.on === id)
}

export async function stepTarget(index: number): Promise<Interactable | undefined> {
  const obj = lens().printObject(index)
  for (let i = 0; i < obj.getChildrenCount(); i++) {
    if (obj.getChild(i).name === "StepTarget") {
      return obj.getChild(i).getComponent(Interactable.getTypeName()) as Interactable
    }
  }
  return undefined
}

/** Every print on furniture sits on a square the scan really found, at that surface's height. */
export function expectPrintsOnRealSurfaces(): void {
  const surfaces = lens().surfaceList()
  const floor = lens().floorHeight!
  lens()
    .printSteps()
    .forEach((step, i) => {
      const y = lens().printPositions()[i].y - floor
      if (!step.on) return expect(Math.abs(y - 0.8) < 2, "floor print height " + y.toFixed(1)).toBe(true)
      const s = surfaces.find((k) => k.id === step.on)
      expect(s !== undefined, "print on a known surface").toBe(true)
      expect(Math.abs(y - s!.h - 0.8) < 3, "print height " + y.toFixed(1) + " vs surface " + s!.h.toFixed(1)).toBe(true)
      const seen = s!.cells.some((c) => Math.abs(c.x - step.x) <= 6 && Math.abs(c.z - step.z) <= 6)
      expect(seen, "print on a scanned square").toBe(true)
    })
}
