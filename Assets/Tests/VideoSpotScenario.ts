// Not a done criterion: checks the video spot and leaves the climb on screen for a capture.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {climbLine, LINE_NO_ROUTE} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"
import {turning} from "./MapDriver"

/**
 * d.walkDone, seeing the walk through as a user would: when no new footprint comes, it is below the
 * view, so tilt the camera down towards it, a little at a time.
 */
async function followWalk(): Promise<void> {
  const back = d.cameraObject().getTransform().getWorldRotation().multiplyVec3(vec3.forward())
  let pitch = Math.asin(-back.y) * MathUtils.RadToDeg
  await turning(async (turn) => {
    let prints = d.lens().printCount
    let since = getTime()
    await waitUntil(
      () => {
        if (d.lens().printCount !== prints) {
          prints = d.lens().printCount
          since = getTime()
        } else if (d.lens().isWalking && getTime() - since > 1 && pitch > -45) {
          pitch -= 4
          since = getTime()
          print("[Tiptoe video] tilting down to " + pitch.toFixed(0) + " degrees after " + prints + " prints")
          turn(0, pitch)
        }
        return !d.lens().isWalking
      },
      25000,
      () => "route to finish walking"
    )
  })
}

@component
export class VideoSpotScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await d.hideAt(new d.Finger(), room.video)
    await waitUntil(() => d.lens().routeKind !== "looking", 10000, () => "an answer")
    await followWalk()
    print("[Tiptoe video] 18 months: " + d.lens().routeKind + " '" + d.lens().lineText + "'")
    expect(d.lens().lineText).toBe(LINE_NO_ROUTE)
    for (const age of [24, 36] as const) {
      await d.pickAge(age)
      await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
      await followWalk()
      print("[Tiptoe video] " + age + " months: " + d.lens().routeKind + " '" + d.lens().lineText + "' surfaces " + d.lens().routeIds.join(">"))
    }
    expect(d.lens().routeKind, "36 months").toBe("climb")
    expect(d.lens().lineText).toBe(climbLine(d.lens().routeIds.length))
    expect(d.lens().arcCount).toBe(d.lens().routeIds.length)
    // Let a late glow finish: the Preview stops drawing when the scenario ends.
    d.hideBanner()
    await sleep(2500)
  }
}
