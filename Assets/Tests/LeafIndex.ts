import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {BeforePinchAnd18Scenario} from "./BeforePinchAnd18Scenario"
import {SliderTo24Scenario} from "./SliderTo24Scenario"
import {ChairAwayScenario} from "./ChairAwayScenario"
import {ChairAwayOutOfViewScenario} from "./ChairAwayOutOfViewScenario"
import {BothAwayScenario} from "./BothAwayScenario"
import {ChairBackScenario} from "./ChairBackScenario"
import {AgeTabScenario} from "./AgeTabScenario"
import {NoRouteAt18Scenario} from "./NoRouteAt18Scenario"
import {OutOfViewArrowScenario} from "./OutOfViewArrowScenario"
import {MovingBlockScenario} from "./MovingBlockScenario"
import {EdgePinchTwiceScenario} from "./EdgePinchTwiceScenario"
import {EdgeQuickSliderScenario} from "./EdgeQuickSliderScenario"
import {EdgeDragMidWalkScenario} from "./EdgeDragMidWalkScenario"
import {EdgeFiveCyclesScenario} from "./EdgeFiveCyclesScenario"
import {EdgeFarDragScenario} from "./EdgeFarDragScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenarios: ScenarioMetadata[] = [
    {id: "c1_before_pinch_and_18_months", typename: BeforePinchAnd18Scenario.getTypeName()},
    {id: "c2_slider_to_24_months", typename: SliderTo24Scenario.getTypeName()},
    {id: "c3_chair_away", typename: ChairAwayScenario.getTypeName()},
    {id: "c3_chair_away_out_of_view", typename: ChairAwayOutOfViewScenario.getTypeName()},
    {id: "c4_both_blocks_away", typename: BothAwayScenario.getTypeName()},
    {id: "c5_chair_back", typename: ChairBackScenario.getTypeName()},
    {id: "extra_age_tab_reopens_slider", typename: AgeTabScenario.getTypeName()},
    {id: "extra_no_route_at_18", typename: NoRouteAt18Scenario.getTypeName()},
    {id: "extra_arrow_box_and_prints", typename: OutOfViewArrowScenario.getTypeName()},
    {id: "extra_moving_block_clears_prints", typename: MovingBlockScenario.getTypeName()},
    {id: "edge_pinch_twice", typename: EdgePinchTwiceScenario.getTypeName()},
    {id: "edge_quick_age_slider", typename: EdgeQuickSliderScenario.getTypeName()},
    {id: "edge_drag_chair_mid_walk", typename: EdgeDragMidWalkScenario.getTypeName()},
    {id: "edge_five_cycles", typename: EdgeFiveCyclesScenario.getTypeName()},
    {id: "edge_far_drag", typename: EdgeFarDragScenario.getTypeName()},
  ]
}
