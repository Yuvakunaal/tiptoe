// Not a done criterion: the panel dragged to one edge, left for a capture.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {edgeShot} from "./MapShot"

@component
export class EdgeBottomScenario extends Scenario {
  run(): Promise<void> {
    return edgeShot(0, -120)
  }
}
