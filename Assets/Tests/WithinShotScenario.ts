import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {shot} from "./Shot"

@component
export class WithinShotScenario extends Scenario {
  run(): Promise<void> {
    return shot(36, "age")
  }
}
