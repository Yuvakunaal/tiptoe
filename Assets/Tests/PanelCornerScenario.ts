import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** The panel is compact and stays in the top-left corner, half a cm in and 100 cm deep, wherever the head goes. */
@component
export class PanelCornerScenario extends Scenario {
  async run(): Promise<void> {
    await m.mapDrawn()
    await sleep(2000)
    const lens = d.lens()
    const corner = () => lens.panelCorner()
    const start = corner().add(vec3.zero())
    const size = lens.panelSize()
    print(`[Tiptoe panel] corner ${start.x.toFixed(1)} ${start.y.toFixed(1)} ${start.z.toFixed(1)}, ${size.x.toFixed(1)} x ${size.y.toFixed(1)} cm`)
    expect(size.x <= 19.5, "about 19 cm wide: " + size.x).toBe(true)
    expect(size.y <= 24, "no more than 24 cm tall: " + size.y).toBe(true)
    expect(Math.abs(start.z - 100) < 0.5, "100 cm ahead: " + start.z).toBe(true)
    expect(start.x < 0 && start.y > 0, "top left").toBe(true)
    // Half a cm out from its corner, up and to the left, is the corner of the display.
    const transform = d.cameraObject().getTransform()
    const out = transform.getWorldTransform().multiplyPoint(new vec3(start.x - 0.5, start.y + 0.5, -start.z))
    const screen = lens.camera.worldSpaceToScreenSpace(out)
    expect(screen.length < 0.01, "0.5 cm inside the edges: " + screen.x.toFixed(3) + ", " + screen.y.toFixed(3)).toBe(true)
    expect(lens.panelInView(), "the whole panel in view").toBe(true)
    expect(lens.panelTextOverflow() <= 0, "text past its room by " + lens.panelTextOverflow()).toBe(true)

    const fixed = async (when: string) => {
      await d.frames(3)
      expect(corner().distance(start) < 0.2, when + ": off its corner by " + corner().distance(start).toFixed(1)).toBe(true)
      expect(lens.panelInView(), when + ": the whole panel in view").toBe(true)
    }
    const finger = new d.Finger()
    await m.turning(async (turn, walk) => {
      for (const [yaw, pitch] of [[10, 0], [40, -15], [-60, 20], [180, -40]]) {
        turn(yaw, pitch)
        await fixed("turned " + yaw + ", " + pitch)
      }
      walk(60, -40)
      await fixed("walked")
      walk(0, 0)
      // It keeps its corner while aimed at and held, and a pinch made as the head turns still lands.
      turn(0, -15)
      await d.frames(3)
      turn(30, -15)
      await d.pickAge(24)
      await waitUntil(() => lens.currentAge === 24, 2000, () => "24 months")
      const control = await d.control("Age36")
      await finger.aimAt(control)
      turn(-30, -15)
      await fixed("aimed at")
      // Let go of the aim and take it again where the pill is now.
      await finger.lookAway()
      await finger.aimAt(control)
      finger.startSelecting()
      turn(10, -5)
      await fixed("held")
      finger.stopSelecting()
      await d.frames(3)
      await finger.lookAway()
    })
  }
}
