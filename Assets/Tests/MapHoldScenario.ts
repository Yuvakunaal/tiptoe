import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** The age control and its button never move while aimed at or held, and glide back once let go. */
@component
export class MapHoldScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(3000)
    const finger = new d.Finger()
    const at = () => d.lens().panelPosition
    const stays = async (from: vec3, when: string) => {
      let most = 0
      const until = getTime() + 1.5
      await waitUntil(
        () => {
          most = Math.max(most, at().distance(from))
          return getTime() >= until
        },
        4000,
        () => when
      )
      expect(most < 0.1, when + ": moved " + most.toFixed(1) + " cm").toBe(true)
    }

    await m.turning(async (turn) => {
      // A drag begun while the control is still gliding sets the age it is dragged to.
      turn(0, -15)
      await sleep(1500)
      turn(30, -15)
      await sleep(150)
      await d.slideTo(0.5)
      await waitUntil(() => d.lens().currentAge === 24, 2000, () => "24 months from a drag during the glide")
      await sleep(2000)

      // The button comes last: letting go of it opens "Check an item".
      for (const name of ["AgeSlider", "CheckButton"]) {
        const control = await d.control(name)
        turn(0, -15)
        await sleep(2000)
        // Caught mid-glide: it stops there.
        const before = at()
        turn(30, -15)
        await sleep(150)
        await finger.aimAt(control)
        await d.frames(2)
        const caught = at()
        expect(caught.distance(before) > 1, name + " caught while gliding").toBe(true)
        await stays(caught, name + " aimed at")
        finger.startSelecting()
        await d.frames(3)
        turn(-30, -15)
        await stays(caught, name + " held")
        finger.stopSelecting()
        await d.frames(3)
        await finger.lookAway()
        await sleep(1500)
        expect(at().distance(caught) > 20, name + " glides back once let go").toBe(true)
      }
    })
  }
}
