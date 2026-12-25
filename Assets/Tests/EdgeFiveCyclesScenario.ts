import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

/** Edge: chair and toy box away and back five times, the last two without waiting. */
@component
export class EdgeFiveCyclesScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    for (let i = 1; i <= 3; i++) {
      await d.dragBlock("Chair", true)
      await d.expectClean("route", i + " chair away")
      await d.dragBlock("ToyBox", true)
      await d.expectClean("none", i + " both away")
      await d.dragBlock("ToyBox", false)
      await d.expectClean("route", i + " toy box back")
      await d.dragBlock("Chair", false)
      await d.expectClean("route", i + " chair back")
    }
    for (let i = 4; i <= 5; i++) {
      await d.dragBlock("Chair", true)
      await d.dragBlock("ToyBox", true)
      await d.dragBlock("Chair", false)
      await d.dragBlock("ToyBox", false)
      await d.expectClean("route", i + " quick cycle")
    }
    expect(d.lens().routeIds.length).toBe(2)
  }
}
