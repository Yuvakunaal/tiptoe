import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {movedMapShot} from "./MapShot"

@component
export class MapShotMovedScenario extends Scenario {
  run(): Promise<void> {
    return movedMapShot()
  }
}
