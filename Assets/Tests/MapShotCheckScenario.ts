import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {checkShot} from "./MapShot"

@component
export class MapShotCheckScenario extends Scenario {
  run(): Promise<void> {
    return checkShot()
  }
}
