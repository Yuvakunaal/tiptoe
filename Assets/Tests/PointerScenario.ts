import {Interactor, InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {IK} from "InteractionKit.lspkg/IK"
import {UserInputSuppressor} from "Leaf.lspkg/Interactors/interactor/UserInputSuppressor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {AGES} from "../Scripts/RouteLogic"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

const TRIES = 5

/**
 * Every control, clicked through the preview's own mouse interactor: a screen position, a camera ray
 * and whatever that ray hits first. Only the operating system's mouse event is stood in for.
 */
@component
export class PointerScenario extends Scenario {
  private mouse: any
  private rows: string[] = []
  private faults: string[] = []

  async run(): Promise<void> {
    const room = await m.mapDrawn()
    await sleep(2000)
    this.mouse = IK.InteractionManager.getInteractorsByType(InteractorInputType.Mouse)[0]
    UserInputSuppressor.getInstance().allow(this.mouse as Interactor)
    const lens = d.lens()

    const ages: Record<number, number> = {12: 0, 18: 0, 24: 0, 36: 0}
    for (let i = 0; i < TRIES; i++) {
      for (const age of AGES) if (await this.click("Age" + age, () => lens.currentAge === age)) ages[age]++
    }
    AGES.forEach((age) => this.row(age + " mo", ages[age]))

    let minus = 0
    let gear = 0
    for (let i = 0; i < TRIES; i++) {
      if (await this.click("Minimise", () => lens.panelMinimised)) minus++
      if (lens.panelMinimised && (await this.click("Gear", () => !lens.panelMinimised))) gear++
    }
    this.row("minus", minus)
    this.row("gear", gear)

    let check = 0
    let back = 0
    for (let i = 0; i < TRIES; i++) {
      if (await this.click("CheckButton", () => lens.phase === "ready")) check++
      if (lens.phase === "ready" && (await this.click("CheckButton", () => lens.phase === "map"))) back++
    }
    this.row("Check an item", check)
    this.row("Back to map", back)

    // The age buttons again in Check mode, waiting for a spot.
    const finger = new d.Finger()
    if (lens.phase === "map") {
      await this.park()
      await d.checkMode(finger)
    }
    const checking: Record<number, number> = {12: 0, 18: 0, 24: 0, 36: 0}
    for (let i = 0; i < TRIES; i++) {
      for (const age of AGES) if (await this.click("Age" + age, () => lens.currentAge === age)) checking[age]++
    }
    AGES.forEach((age) => this.row(age + " mo in Check", checking[age]))
    await this.park()

    // "Move this away" appears after pinching a footprint on the way to a hidden item.
    await d.pickAge(18)
    await d.hideAt(finger, room.climb)
    await d.walkDone()
    let move = 0
    for (let i = 0; i < TRIES; i++) {
      const id = lens.routeIds[0]
      const moved = () => lens.surfaceList().some((s) => s.id === id && s.moved)
      await finger.trigger((await d.stepTarget(d.printOn(id)))!)
      if (!(await this.click("MoveButton", moved))) continue
      move++
      await d.walkDone()
      await finger.trigger(await d.control("MovedTarget" + id))
      await waitUntil(() => !moved() && lens.printCount > 0, 3000, () => "the surface back")
      await d.walkDone()
    }
    this.row("Move this away", move)

    print("[Tiptoe pointer] room=" + room.name + " | " + this.rows.join(" | "))
    expect(this.faults.join(", "), "controls that missed a click").toBe("")
  }

  /** Take the mouse off the panel: the scripted finger gets no hover on a control the mouse holds. */
  private async park(): Promise<void> {
    const away = new vec2(0.9, 0.9)
    this.mouse.touchRayProvider.onHoverEvent({getHoverPosition: () => away})
    await d.frames(4)
  }

  private row(name: string, passed: number): void {
    this.rows.push(`${name} ${passed}/${TRIES}`)
    if (passed < TRIES) this.faults.push(`${name} ${passed}/${TRIES}`)
  }

  /** Move to where the control is drawn, press once and release once; true if it then did its job. */
  private async click(name: string, done: () => boolean): Promise<boolean> {
    // A click proves nothing if what it should do is already so.
    if (done()) {
      print("[Tiptoe pointer] not tried: " + name + ", already so")
      return false
    }
    const target = await d.control(name)
    const camera = d.cameraObject().getComponent("Component.Camera") as Camera
    const drawnAt = () => camera.worldSpaceToScreenSpace(target.sceneObject.getTransform().getWorldPosition())
    // The panel grows back out of the gear: aim once the button has stopped moving, as a person would.
    let at = drawnAt()
    for (let i = 0; i < 30; i++) {
      await d.frames(3)
      const next = drawnAt()
      const still = next.distance(at) < 0.001
      at = next
      if (still) break
    }
    const rays = this.mouse.touchRayProvider
    rays.onHoverEvent({getHoverPosition: () => at})
    await d.frames(4)
    rays.onTouchStartEvent({getTouchPosition: () => at})
    this.mouse.isDown = true
    await d.frames(4)
    rays.onTouchEndEvent({getTouchPosition: () => at})
    this.mouse.isDown = false
    try {
      await waitUntil(done, 1000, () => name)
    } catch (e) {
      const hit = this.mouse.currentInteractable
      const now = drawnAt()
      print("[Tiptoe pointer] miss: " + name + ", the pointer was on " + (hit ? hit.sceneObject.name : "nothing") +
        ", aimed y=" + at.y.toFixed(3) + " button now y=" + now.y.toFixed(3) + " text=" + JSON.stringify(d.lens().lineText))
      return false
    }
    await d.frames(4)
    return true
  }
}
