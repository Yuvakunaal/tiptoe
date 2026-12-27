import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {RULES, upLine} from "../Scripts/RouteLogic"
import {LEVEL_COLORS, reachLine} from "../Scripts/MapView"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** Map 2: levels appear in order with their tints; one "hands reach N cm" label, where the user looks. */
@component
export class MapLevelsScenario extends Scenario {
  async run(): Promise<void> {
    const room = await m.mapDrawn()
    const before = d.lens().mapNodes().map((n) => ({id: n.id, start: n.start}))
    const second = await m.findSecond(room)
    expect(second.level, "written-down second-level surface").toBe(2)
    // A surface found later joins without the others being drawn again.
    for (const old of before) {
      const now = d.lens().mapNodes().find((n) => n.id === old.id)
      if (now) expect(now.start, "surface #" + old.id + " not redrawn").toBe(old.start)
    }

    // A change of age draws the whole map again: watch it.
    const changed = getTime()
    await d.pickAge(24)
    await waitUntil(() => d.lens().currentAge === 24, 2000, () => "24 months")
    let most = 0
    await waitUntil(
      () => {
        most = Math.max(most, m.labelled().length)
        const nodes = d.lens().mapNodes()
        return nodes.length > 0 && nodes.every((n) => m.seen(n) && n.start > changed && getTime() > n.animUntil + 0.2 && n.dimmed)
      },
      10000,
      () => "every level drawn and settled"
    )
    expect(most <= 1, "one label at a time, saw " + most).toBe(true)

    const nodes = d.lens().mapNodes()
    const levels = nodes.map((n) => n.level).filter((l, i, a) => a.indexOf(l) === i)
    print("[Tiptoe map] " + room.name + " levels " + levels.join(",") + ": " + m.describe())
    expect(levels.join(), "two levels").toBe("1,2")
    const all = d.lens().mapSurfaces()
    print(
      "[Tiptoe map] starts after the change: " +
        nodes.map((n) => `#${n.id} L${n.level} ${Math.round(all.find((s) => s.id === n.id)!.h)}cm ${(n.start - changed).toFixed(2)}s`).join(", ")
    )
    const starts = (level: number) => nodes.filter((n) => n.level === level).map((n) => n.start)
    expect(Math.min(...starts(2)) - Math.max(...starts(1)) >= 0.5, "level 2 after level 1").toBe(true)
    for (const n of nodes) {
      const tint = n.tintMaterial.mainPass.baseColor
      const want = LEVEL_COLORS[Math.min(n.level, 3) - 1]
      const off = Math.abs(tint.r - want.r) + Math.abs(tint.g - want.g) + Math.abs(tint.b - want.b)
      expect(off < 0.05, "tint of level " + n.level).toBe(true)
    }

    // Look at each reached surface in turn: it, and only it, gets the label.
    await m.turning(async (turn, walk, lookAt) => {
      for (const target of d.lens().mapNodes()) {
        lookAt(target.foot)
        await sleep(400)
        const shown = m.labelled()
        expect(shown.length, "labels while looking at #" + target.id).toBe(1)
        const n = shown[0]
        // The surface looked at, or one so close to it in the view that the label need not move.
        expect(m.offView(n.foot) <= 4, "label " + m.offView(n.foot).toFixed(1) + " degrees from the middle").toBe(true)
        const s = d.lens().mapSurfaces().find((k) => k.id === n.id)!
        const label = n.label.getSceneObject().getTransform().getWorldPosition()
        // It stands beside the badge of this step: close, not on it, and whole on the display.
        const badge = d.lens().badgeAt(n.id)!
        const far = Math.max(1, label.distance(d.cameraObject().getTransform().getWorldPosition()) / 130)
        const apart = label.distance(badge) / far
        expect(apart > 5 && apart < 18, "label " + apart.toFixed(0) + " cm from its badge").toBe(true)
        expect(d.lens().labelInView(n), "the label whole on the display").toBe(true)
        expect(d.lens().panelInView(), "the whole panel in view while looking at #" + n.id).toBe(true)
        const up = Math.round(Math.max(0, n.climb.to.h - n.climb.from.h))
        expect(n.label.text).toBe(upLine(up, RULES[24].maxStep) + "\n" + reachLine(Math.round(s.h + RULES[24].reach)))
        // A small movement of the head keeps it.
        lookAt(n.foot.add(new vec3(3, 0, 0)))
        await sleep(200)
        expect(m.labelled().map((k) => k.id).join(), "label kept").toBe("" + n.id)
      }
    })
  }
}
