import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {LINE_PINCH} from "../Scripts/Tiptoe"
import * as d from "./TiptoeDriver"

/** 1: surfaces at different heights glow within 2 s; no footprints or slider before hiding. */
@component
export class ScanScenario extends Scenario {
  async run(): Promise<void> {
    const room = await d.room()
    await sleep(2500)
    const lens = d.lens()
    const all = [{h: 0, x: 0, z: 0}].concat(room.surfaces)
    const heights: number[] = []
    const surfaces = all.map((want) => ({
      want,
      found: want.h === 0 ? lens.surfaceList().find((s) => Math.abs(s.h) <= 3) : d.surfaceAt(want.x, want.z, want.h),
    }))
    // Report every time before judging any of them.
    for (const {want, found} of surfaces) {
      const after = found ? (found.foundAt - lens.startedAt).toFixed(2) + " s" : "not found"
      print("[Tiptoe test] " + want.h + " cm surface: " + after)
    }
    for (const {want, found} of surfaces) {
      expect(found !== undefined, "surface at " + want.h + " cm found").toBe(true)
      const after = found!.foundAt - lens.startedAt
      expect(after <= 2, want.h + " cm surface glowed " + after.toFixed(2) + " s after the Lens started").toBe(true)
      expect(lens.glowed.indexOf(found!.id) >= 0, "it glowed").toBe(true)
      heights.push(Math.round(found!.h))
    }
    expect(new Set(heights).size, "different heights").toBe(all.length)
    expect(lens.glowCount, "the glow is brief").toBeLessThan(lens.glowed.length)
    expect(lens.printCount).toBe(0)
    expect(lens.sliderVisible).toBe(false)
    expect(lens.lineText).toBe(LINE_PINCH)
  }
}
