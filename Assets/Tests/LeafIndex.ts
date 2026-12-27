import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {BasicFlowScenario} from "./BasicFlowScenario"
import {EarlyPinchScenario} from "./EarlyPinchScenario"
import {Shot18Scenario} from "./Shot18Scenario"
import {Shot24Scenario} from "./Shot24Scenario"
import {Shot36Scenario} from "./Shot36Scenario"
import {MapScenario} from "./MapScenario"
import {MapLevelsScenario} from "./MapLevelsScenario"
import {MapAgeScenario} from "./MapAgeScenario"
import {MapMoveScenario} from "./MapMoveScenario"
import {MapCheckScenario} from "./MapCheckScenario"
import {MapHoldScenario} from "./MapHoldScenario"
import {MapShotCheckScenario} from "./MapShotCheckScenario"
import {MapShotMovedScenario} from "./MapShotMovedScenario"
import {SurveyScenario} from "./SurveyScenario"
import {MapShot18Scenario} from "./MapShot18Scenario"
import {MapShot24Scenario} from "./MapShot24Scenario"
import {MapShot36Scenario} from "./MapShot36Scenario"
import {MapShotLabelsScenario} from "./MapShotLabelsScenario"
import {ClimbScenario} from "./ClimbScenario"
import {AgeScenario} from "./AgeScenario"
import {MoveRestoreScenario} from "./MoveRestoreScenario"
import {HideAgainScenario} from "./HideAgainScenario"
import {ArrowScenario} from "./ArrowScenario"
import {Video18Scenario} from "./Video18Scenario"
import {Video24Scenario} from "./Video24Scenario"
import {MoveButtonShotScenario} from "./MoveButtonShotScenario"
import {MovedShotScenario} from "./MovedShotScenario"
import {VideoSpotScenario} from "./VideoSpotScenario"
import {WithinShotScenario} from "./WithinShotScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenarios: ScenarioMetadata[] = [
    {id: "c0_basic_flow", typename: BasicFlowScenario.getTypeName()},
    {id: "m1_map", typename: MapScenario.getTypeName()},
    {id: "m2_levels", typename: MapLevelsScenario.getTypeName()},
    {id: "m3_age", typename: MapAgeScenario.getTypeName()},
    {id: "m4_move", typename: MapMoveScenario.getTypeName()},
    {id: "m5_check", typename: MapCheckScenario.getTypeName()},
    {id: "m6_hold", typename: MapHoldScenario.getTypeName()},
    {id: "c2_climb", typename: ClimbScenario.getTypeName()},
    {id: "c2_early_pinch", typename: EarlyPinchScenario.getTypeName()},
    {id: "c3_age", typename: AgeScenario.getTypeName()},
    {id: "c4_move_restore", typename: MoveRestoreScenario.getTypeName()},
    {id: "c4_out_of_view_arrow", typename: ArrowScenario.getTypeName()},
    {id: "c5_hide_again", typename: HideAgainScenario.getTypeName()},
    {id: "shot_18", typename: Shot18Scenario.getTypeName()},
    {id: "shot_24", typename: Shot24Scenario.getTypeName()},
    {id: "shot_36", typename: Shot36Scenario.getTypeName()},
    {id: "video_18", typename: Video18Scenario.getTypeName()},
    {id: "video_24", typename: Video24Scenario.getTypeName()},
    {id: "shot_move_button", typename: MoveButtonShotScenario.getTypeName()},
    {id: "shot_moved_away", typename: MovedShotScenario.getTypeName()},
    {id: "map_shot_18", typename: MapShot18Scenario.getTypeName()},
    {id: "map_shot_24", typename: MapShot24Scenario.getTypeName()},
    {id: "map_shot_36", typename: MapShot36Scenario.getTypeName()},
    {id: "map_shot_labels", typename: MapShotLabelsScenario.getTypeName()},
    {id: "map_shot_check", typename: MapShotCheckScenario.getTypeName()},
    {id: "map_shot_moved", typename: MapShotMovedScenario.getTypeName()},
    {id: "survey", typename: SurveyScenario.getTypeName()},
    {id: "video_spot", typename: VideoSpotScenario.getTypeName()},
    {id: "shot_within", typename: WithinShotScenario.getTypeName()},
  ]
}
