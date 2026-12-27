// Not done criteria: these leave the Lens in a finished state so the Preview can be captured.
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import * as d from "./TiptoeDriver"

export async function shot(age: 12 | 18 | 24 | 36, spot: "shot" | "video" | "age" = "shot"): Promise<void> {
  const room = await d.room()
  await d.hideAt(new d.Finger(), room[spot])
  if (age !== 18) {
    await d.pickAge(age)
    await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
    // The Lens answers again for the new age.
    await sleep(1500)
  }
  await waitUntil(() => d.lens().routeKind !== "looking", 10000, () => "an answer")
  await d.walkDone()
  print("[Tiptoe shot] " + age + " months: " + d.lens().routeKind + " '" + d.lens().lineText + "' prints=" + d.lens().printCount)
  await settle()
}

/** Leaves the button showing after a step is pinched, or (press) the step moved away. */
export async function moveShot(press: boolean): Promise<void> {
  const room = await d.room()
  const finger = new d.Finger()
  await d.hideAt(finger, room.shot)
  await d.walkDone()
  const moved = d.lens().routeIds[0]
  await finger.trigger((await d.stepTarget(d.printOn(moved)))!)
  await d.control("MoveButton")
  if (!press) return settle()
  await finger.trigger(await d.control("MoveButton"))
  await waitUntil(() => d.lens().routeIds.indexOf(moved) < 0, 2000, () => "route update")
  await d.walkDone()
  print("[Tiptoe shot] moved away: " + d.lens().routeKind + " '" + d.lens().lineText + "'")
  await settle()
}

/** The Preview stops drawing when a scenario ends: let fades and glows finish first. */
function settle(): Promise<void> {
  d.hideBanner()
  return sleep(2500).then(() => print("[Tiptoe shot] behind panel=" + d.lens().panelCovers()))
}
