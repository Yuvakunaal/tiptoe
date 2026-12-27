import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {mapShot} from "./MapShot"

@component
export class MapShotGear18Scenario extends Scenario {
  run(): Promise<void> {
    return mapShot(18, false, true)
  }
}
