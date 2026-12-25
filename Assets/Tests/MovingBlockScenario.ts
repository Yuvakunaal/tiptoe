import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as d from "./TiptoeDriver"

/** Extra: prints and arcs on a block go while it is still held; an arc marks each hop. */
@component
export class MovingBlockScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    expect(d.lens().arcCount, "floor to chair, chair to counter").toBe(2)
    expect(d.lens().printsOn("chair")).toBeGreaterThan(0)

    const grab = d.sceneObject("Chair")
    let held: Interactable | undefined
    for (let i = 0; i < grab.getChildrenCount(); i++) {
      if (grab.getChild(i).name === "Grab") held = grab.getChild(i).getComponent(Interactable.getTypeName()) as Interactable
    }
    const startZ = grab.getTransform().getWorldPosition().z
    let samples = 0
    let worstPrints = 0
    let worstArcs = 0
    const stop = held!.onDragUpdate.add(() => {
      if (Math.abs(grab.getTransform().getWorldPosition().z - startZ) < 2) return
      samples++
      worstPrints = Math.max(worstPrints, d.lens().printsOn("chair"))
      worstArcs = Math.max(worstArcs, d.lens().arcCount)
    })
    try {
      await d.dragBlock("Chair", true)
    } finally {
      stop()
    }
    expect(samples, "drag was observed").toBeGreaterThan(0)
    expect(worstPrints, "prints left on the chair while held").toBe(0)
    expect(worstArcs, "arcs to the chair while held").toBe(0)
    await waitUntil(() => d.lens().handprintVisible, 9000, () => "toy box route")
    expect(d.lens().arcCount, "floor to toy box, toy box to counter").toBe(2)
  }
}
