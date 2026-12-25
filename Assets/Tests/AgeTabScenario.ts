import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import * as d from "./TiptoeDriver"

/** Extra, not a done criterion: the slider shrinks to the age tab and a hand pinch reopens it. */
@component
export class AgeTabScenario extends Scenario {
  async run(): Promise<void> {
    await d.reach24()
    await waitUntil(() => d.sceneObject("TabHost").enabled, 8000, () => "age tab")
    await LeafHandInteractor.get("right").trigger(await d.target("AgeTab"))
    await waitUntil(() => d.sceneObject("SliderHost").enabled, 2000, () => "slider reopened")
    expect(d.sceneObject("TabHost").enabled).toBe(false)
    expect(d.lens().currentAge, "age unchanged by reopening").toBe(24)
  }
}
