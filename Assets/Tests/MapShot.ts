// Not done criteria: these leave the map in a state for the Preview to be captured.
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import * as d from "./TiptoeDriver"
import * as m from "./MapDriver"
import {dragBy} from "./PanelDriver"

/** The map at an age. `animating` ends the run while the top level's labels are up. */
export async function mapShot(age: 12 | 18 | 24 | 36, animating: boolean = false): Promise<void> {
  await m.mapDrawn()
  await sleep(4000)
  if (age !== 18) {
    await d.pickAge(age)
    await waitUntil(() => d.lens().currentAge === age, 2000, () => age + " months")
  }
  // At 12 months a room may have nothing within a step: then there is no map to wait for.
  await sleep(3000)
  if (d.lens().mapNodes().length) await m.mapDrawn()
  // The Preview stops drawing when a scenario ends, so this freezes the frame.
  d.hideBanner()
  await sleep(animating ? 200 : 4000)
  print("[Tiptoe shot] map " + age + " behind panel=" + d.lens().panelCovers() + " " + m.describe())
}

/** After pinching "Check an item". */
export async function checkShot(): Promise<void> {
  await m.mapDrawn()
  await sleep(4000)
  await d.checkMode(new d.Finger())
  d.hideBanner()
  await sleep(3000)
  print("[Tiptoe shot] pinch a spot behind panel=" + d.lens().panelCovers())
}

/** A step near the middle of the view moved away, one with something depending on it if there is one. */
export async function movedMapShot(): Promise<void> {
  await m.mapDrawn()
  await m.steady()
  const nodes = d.lens().mapNodes()
  const parents = nodes.filter((n) => nodes.some((k) => k.from === n.id))
  const from = parents.length ? parents : nodes
  const node = from.sort((a, b) => m.offView(a.foot) - m.offView(b.foot))[0]
  const step = node.prints.find((p) => p.step.on === node.id)!
  const target = step.obj.children.find((o) => o.name === "StepTarget")!
  const finger = new d.Finger()
  await finger.trigger(target.getComponent(Interactable.getTypeName()) as Interactable)
  await finger.trigger(await d.control("MoveButton"))
  d.hideBanner()
  await sleep(4000)
  print("[Tiptoe shot] map moved behind panel=" + d.lens().panelCovers())
  print("[Tiptoe shot] moved #" + node.id + ": " + m.describe())
}

export async function miniShot(): Promise<void> {
  await m.mapDrawn()
  await sleep(4000)
  await new d.Finger().trigger(await d.control("Minimise"))
  d.hideBanner()
  await sleep(3000)
}

export async function edgeShot(right: number, up: number): Promise<void> {
  await m.mapDrawn()
  await sleep(4000)
  await dragBy("PanelBar", right, up)
  d.hideBanner()
  await sleep(3000)
  const at = d.lens().panelAngles()
  print(`[Tiptoe shot] edge yaw ${at.yaw.toFixed(1)} pitch ${at.pitch.toFixed(1)}`)
}
