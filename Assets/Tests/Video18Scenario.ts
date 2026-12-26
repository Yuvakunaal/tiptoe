import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {shot} from "./Shot"

@component
export class Video18Scenario extends Scenario {
  run(): Promise<void> {
    return shot(18, "video")
  }
}
