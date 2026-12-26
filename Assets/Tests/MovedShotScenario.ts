import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {moveShot} from "./Shot"

@component
export class MovedShotScenario extends Scenario {
  run(): Promise<void> {
    return moveShot(true)
  }
}
