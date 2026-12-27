import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {miniShot} from "./MapShot"

@component
export class MapShotMiniScenario extends Scenario {
  run(): Promise<void> {
    return miniShot()
  }
}
