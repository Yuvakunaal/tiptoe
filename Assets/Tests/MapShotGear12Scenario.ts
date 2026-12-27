import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {mapShot} from "./MapShot"

@component
export class MapShotGear12Scenario extends Scenario {
  run(): Promise<void> {
    return mapShot(12, false, true)
  }
}
