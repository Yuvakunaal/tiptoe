import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {AGES} from "../Scripts/RouteLogic"
import {LINE_MISSED, LINE_PINCH, mapLine} from "../Scripts/Tiptoe"
import {FOOTNOTE, removedNote} from "../Scripts/Panel"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/**
 * Map 11: rapid presses leave one clean map, a removed surface is called a simulation until it is
 * restored, and a pinch that finds no surface says so.
 */
@component
export class FeedbackScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    const lens = d.lens()
    const finger = new d.Finger()

    // Every age in turn, without waiting for any map to finish drawing.
    for (const age of AGES.concat(AGES, [18])) await finger.trigger(await d.control("Age" + age))
    await waitUntil(() => lens.currentAge === 18, 2000, () => "18 months")
    await m.steady()
    const nodes = lens.mapNodes()
    expect(nodes.map((n) => n.id).filter((id, i, all) => all.indexOf(id) !== i).join(), "no surface drawn twice").toBe("")
    expect(lens.lineText).toBe(mapLine(nodes.length))
    expect(lens.footnote).toBe(FOOTNOTE)
    await d.panelClear("after rapid ages")

    // Remove a surface in the Lens: the panel says it is a simulation, and undoing takes that back.
    const step = lens.mapNodes()[0].prints.find((p) => p.step.on === lens.mapNodes()[0].id)!
    const id = step.step.on
    await finger.trigger(step.obj.children.find((o) => o.name === "StepTarget")!.getComponent(Interactable.getTypeName()) as Interactable)
    await finger.trigger(await d.control("MoveButton"))
    await waitUntil(() => lens.footnote === removedNote(1), 2000, () => "the simulation note")
    await d.panelClear("removed")
    await finger.trigger(await d.control("MovedTarget" + id))
    await waitUntil(() => lens.footnote === FOOTNOTE, 2000, () => "the note back")

    // Into the check and out again, twice, at once.
    for (let i = 0; i < 4; i++) await finger.trigger(await d.control("CheckButton"))
    await waitUntil(() => lens.phase === "map", 2000, () => "the map")
    await m.mapDrawn()

    await d.checkMode(finger)
    expect(lens.lineText).toBe(LINE_PINCH)
    // Behind the head there is nothing scanned to hit.
    const camera = d.cameraObject().getTransform()
    const behind = camera.getWorldRotation().multiplyVec3(vec3.forward()).uniformScale(200)
    await finger.pinchAt(camera.getWorldPosition().add(behind))
    await waitUntil(() => lens.lineText === LINE_MISSED, 2000, () => "told that nothing was hit")
    expect(lens.phase).toBe("ready")
    await d.panelClear("missed")
    await waitUntil(() => lens.lineText === LINE_PINCH, 4000, () => "asked again")
  }
}
