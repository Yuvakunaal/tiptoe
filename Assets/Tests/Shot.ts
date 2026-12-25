// Not done criteria: these leave the Lens in a finished state so the Preview can be captured.
import {waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

export async function shot(age: 18 | 24 | 36): Promise<void> {
  const room = await d.room()
  await d.hideAt(new d.Finger(), room.shot)
  if (age !== 18) {
    await d.slideTo(age === 24 ? 0.5 : 1)
    await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
  }
  await waitUntil(() => d.lens().routeKind !== "looking", 10000, () => "an answer")
  await d.walkDone()
  print("[Tiptoe shot] " + age + " months: " + d.lens().routeKind + " '" + d.lens().lineText + "' prints=" + d.lens().printCount)
}
