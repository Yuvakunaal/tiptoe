import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {LINE_MOVED} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Map 4: move a step away and it and what depended on it update within 2 s; restoring brings them back. */
@component
export class MapMoveScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    await m.findSecond(room)
    await m.steady()
    const second = m.nodeFor(room.second.x, room.second.z, room.second.h)!
    const moved = second.from
    const lens = d.lens()
    const dependents = lens.mapNodes().filter((n) => n.from === moved).map((n) => n.id)
    expect(moved > 0 && dependents.length > 0, "a step with something depending on it").toBe(true)
    const before = lens.mapNodes().map((n) => n.id)

    const step = lens.mapNodes().find((n) => n.id === moved)!.prints.find((p) => p.step.on === moved)!
    const target = step.obj.children.find((o) => o.name === "StepTarget")!
    const finger = new d.Finger()
    await finger.trigger(target.getComponent(Interactable.getTypeName()) as Interactable)
    await finger.trigger(await d.control("MoveButton"))
    let released = getTime()
    const updated = () => {
      const nodes = lens.mapNodes()
      return (
        nodes.every((n) => n.id !== moved && n.from !== moved) &&
        nodes.every(m.drawn) &&
        lens.surfaceList().find((s) => s.id === moved)!.moved
      )
    }
    await waitUntil(updated, 2000, () => "the map to update")
    print(
      `[Tiptoe map] ${room.name} moved #${moved} (depended on: ${dependents.join()}): updated ${(getTime() - released).toFixed(2)} s, ${m.describe()}`
    )
    expect(findSceneObjectByName("Moved" + moved)!.getChild(0).getComponent("Component.Text").text).toBe(LINE_MOVED)

    await finger.trigger(await d.control("MovedTarget" + moved))
    released = getTime()
    await waitUntil(
      () => before.every((id) => lens.mapNodes().some((n) => n.id === id)) && lens.mapNodes().every(m.drawn),
      2000,
      () => "everything back; missing " + before.filter((id) => !lens.mapNodes().some((n) => n.id === id)).join() + " of " + before.join() + ": " + m.describe()
    )
    print("[Tiptoe map] back " + (getTime() - released).toFixed(2) + " s after release")
  }
}
