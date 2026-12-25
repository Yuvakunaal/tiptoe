import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Edge: furniture dragged very far, behind the viewer and into the counter stays in the marked area. */
@component
export class EdgeFarDragScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    const pushes: [string, vec3][] = [
      ["far left", new vec3(-40, 0, 0)],
      ["far right", new vec3(40, 0, 0)],
      ["behind the viewer", new vec3(0, 0, 40)],
      ["into the counter", new vec3(0, 0, -40)],
    ]
    for (const [host, depth] of [["Chair", 38], ["ToyBox", 36]] as [string, number][]) {
      for (const [name, perFrame] of pushes) {
        await d.dragBlockBy(host, perFrame)
        const p = d.sceneObject(host).getTransform().getWorldPosition()
        print(`[Tiptoe] ${host} ${name}: x ${p.x.toFixed(0)}, z ${p.z.toFixed(0)}`)
        expect(p.x >= -90 && p.x <= 100, host + " " + name + ": x in the marked area").toBe(true)
        expect(p.z <= -255 && p.z >= -(330 - depth / 2 - 1), host + " " + name + ": z in the marked area").toBe(true)
        expect(p.y, "stays on the floor").toBe(d.FLOOR)
        await d.walkDone()
        await sleep(2200)
        await d.expectClean(d.lens().routeIds.length ? "route" : "none", host + " " + name)
      }
    }
  }
}
