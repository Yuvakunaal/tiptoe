// Not a done criterion: turns all the way round and reports every surface and the map at each age.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {climbMap} from "../Scripts/RouteLogic"
import * as d from "./TiptoeDriver"
import {turning} from "./MapDriver"

@component
export class SurveyScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await turning(async (turn, walk) => {
      for (const [x, z] of [[0, 0], [-200, -150], [200, -150], [-200, -450], [200, -450], [0, 200]]) {
        walk(x, z)
        for (const pitch of [-35, -60]) {
          for (let yaw = 0; yaw < 360; yaw += 45) {
            turn(yaw, pitch)
            await sleep(400)
          }
        }
      }
    })
    const tops = d.lens().surfaceList()
    print("[Tiptoe survey] " + room.name + " surfaces: " + tops.map((s) => `#${s.id} ${Math.round(s.h)}cm x${s.cells.length} x ${Math.round(Math.min(...s.cells.map((c) => c.x)))}..${Math.round(Math.max(...s.cells.map((c) => c.x)))} z ${Math.round(Math.min(...s.cells.map((c) => c.z)))}..${Math.round(Math.max(...s.cells.map((c) => c.z)))}`).join("; "))
    for (const age of [18, 24] as const) {
      const map = climbMap(tops, age, {x: 0, z: 0})
      print(`[Tiptoe survey] ${room.name} map ${age}: ` + map.map((r) => `L${r.level} #${r.id}<${r.from}`).join("; "))
    }
  }
}
