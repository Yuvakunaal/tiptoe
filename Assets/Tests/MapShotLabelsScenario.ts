import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {mapShot} from "./MapShot"

@component
export class MapShotLabelsScenario extends Scenario {
  run(): Promise<void> {
    return mapShot(36, true)
  }
}
