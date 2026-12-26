// Not done criteria: these leave the map in a state for the Preview to be captured.
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"

/** The map at an age. `animating` ends the run while the top level's labels are up. */
export async function mapShot(age: 18 | 24 | 36, animating: boolean = false): Promise<void> {
  await m.mapDrawn()
  await sleep(4000)
  if (age !== 18) {
    await d.slideTo(age === 24 ? 0.5 : 1)
    await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
  }
  await m.mapDrawn()
  // The Preview stops drawing when a scenario ends, so this freezes the frame.
  await sleep(animating ? 200 : 4000)
  print("[Tiptoe shot] map " + age + ": " + m.describe())
}
