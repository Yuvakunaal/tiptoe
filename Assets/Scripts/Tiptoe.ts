// Tiptoe: shows how a toddler could climb to something you put up high.
// Design: devpost/design-brief.md. The room is a hand-marked stand-in; nothing is recognised.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {Age, Route, Step, Surface, findRoute, planSteps} from "./RouteLogic"
import * as Shapes from "./Shapes"

const FLOOR_Y = -160 // eye height 160 cm: the world origin is where the head starts
// In view at the brief's 12 degree downward gaze.
const START = {x: -55, d: 280} // first floor print: 50 cm in front of the counter
const AGES: Age[] = [18, 24, 36]
const TARGET_HEIGHT = 170

const FIRST_PRINT_AFTER_PINCH = 0.5
const PRINT_INTERVAL = 0.4
const START_AFTER_AGE_CHANGE = 0.3
const FADE = 0.5
const PAUSE_AFTER_FADE = 1.0
const SLIDER_SHRINKS_AFTER = 3.0
const COUNTER_TILT = (25 * Math.PI) / 180 // counter-top prints lean towards the viewer
const ARC_BOW = 15 // cm sideways at the middle of a hop
// Sit-down: two feet come together, hold, then everything fades. The brief allows 2 s in all.
const SIT_JOIN = 0.4
const SIT_HOLD = 0.5
const SIT_FADE = 0.6

export const LINE_PINCH = "Pinch what you're hiding"
export const LINE_TRY_24 = "Now try 24 months"
export const LINE_NO_ROUTE = "No route with the furniture you marked"

const TEAL = new vec4(0.45, 1.0, 0.9, 1)
const BLOCK_COLOR = new vec4(0.55, 0.72, 1.0, 1)

type Block = {
  id: string
  host: SceneObject
  w: number
  h: number
  d: number
  fill: Material
}

type Print = {obj: SceneObject; material: Material; glow: Material; step: Step}
/** Dotted line for one hop from one level to the next. */
type Arc = {obj: SceneObject; material: Material; from: string | null; to: string | null}
type Fading = {arcs: Arc[]; prints: Print[]; start: number; duration: number; sit: boolean}

@component
export class Tiptoe extends BaseScriptComponent {
  @input camera: Camera
  @input flat: Material
  @input counter: SceneObject
  @input chair: SceneObject
  @input toyBox: SceneObject
  @input shelf: SceneObject
  @input medicineBox: SceneObject
  @input sliderHost: SceneObject
  @input tabHost: SceneObject
  @input printRoot: SceneObject

  private blocks: Block[] = []
  private age: Age = 18
  private picked = false
  private route: Route = {ids: [], reaches: false}
  private signature = "idle"

  private steps: Step[] = []
  private nextStep = 0
  private walking = false
  private nextAt = 0
  private prints: Print[] = []
  private arcs: Arc[] = []
  private fading: Fading[] = []

  private slider: Slider
  private sliderValueText: Text[] = []
  private pulse: SceneObject
  private tabButton: Button
  private tabText: {text: string}
  private shrinkAt = -1
  private commitPending = false
  private holding = false
  private pulsing = false

  private ring: SceneObject
  private ringMaterial: Material
  private hand: SceneObject
  private promptLine: Text
  private line: Text
  private arrow: SceneObject
  private arrowTarget = ""

  private taps: AudioComponent[] = []
  private nextEmitter = 0

  /** Counters and state read by the LEAF scenarios. */
  tapCount = 0
  get currentAge(): Age {
    return this.age
  }
  get routeIds(): string[] {
    return this.route.ids.slice()
  }
  get printCount(): number {
    return this.prints.length
  }
  get isWalking(): boolean {
    return this.walking
  }
  get handprintVisible(): boolean {
    return this.hand.enabled
  }
  get lineText(): string {
    return this.line.getSceneObject().enabled ? this.line.text : ""
  }
  get arrowVisible(): boolean {
    return this.arrow.enabled
  }
  get arcCount(): number {
    return this.arcs.length
  }
  /** Prints still shown on a block, including ones fading out. */
  printsOn(id: string): number {
    const live = this.prints.filter((p) => p.step.on === id).length
    return this.fading.reduce((n, f) => n + f.prints.filter((p) => p.step.on === id).length, live)
  }
  printPositions(): vec3[] {
    return this.prints.map((p) => p.obj.getTransform().getWorldPosition())
  }

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.build())
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  private build(): void {
    this.buildCounterAndShelf()
    this.blocks = [
      this.buildBlock("chair", "chair", this.chair, 38, 45, 38, true),
      this.buildBlock("toybox", "toy box", this.toyBox, 46, 45, 36, true),
      this.buildBlock("counter", "counter", this.counter, 100, 95, 55, false),
    ]
    this.buildMedicineBox()
    this.buildSlider()
    this.buildTab()
    this.buildLines()
    this.buildArrow()
    this.buildSound()
  }

  // ---------------------------------------------------------------- scene

  private buildBlock(
    id: string,
    name: string,
    host: SceneObject,
    w: number,
    h: number,
    d: number,
    movable: boolean
  ): Block {
    const fill = Shapes.flatMaterial(this.flat, this.tint(BLOCK_COLOR, movable ? 0.2 : 0.12))
    const edge = Shapes.flatMaterial(this.flat, this.tint(BLOCK_COLOR, movable ? 0.85 : 0.5))
    const shape = this.blockShape(id, w, h, d)
    Shapes.addVisual(Shapes.child(host, "Fill"), Shapes.polyMesh(shape.faces), fill, 1)
    Shapes.addVisual(Shapes.child(host, "Edges"), Shapes.polyMesh(shape.edges), edge, 2)
    const front = d / 2 + 1
    // Labels sit high: the counter's clear the blocks in front, and a moved block's stay in view.
    const nameAt = movable ? 0.95 : 0.88
    const markedAt = movable ? 0.65 : 0.74
    Shapes.label(host, "Name", name, 340, new vec3(0, h * nameAt, front))
    Shapes.label(host, "Marked", "marked", 260, new vec3(0, h * markedAt, front))

    const block: Block = {id, host, w, h, d, fill}
    if (movable) this.makeDraggable(block)
    return block
  }

  /** Looks only: the grab collider and route rules use the plain w x h x d box. */
  private blockShape(id: string, w: number, h: number, d: number): {faces: Shapes.Poly[]; edges: Shapes.Poly[]} {
    const faces: Shapes.Poly[] = []
    const edges: Shapes.Poly[] = []
    const part = (pw: number, ph: number, pd: number, x: number, y: number, z: number) => {
      const at = new vec3(x, y, z)
      faces.push(...Shapes.shift(Shapes.boxFaces(pw, ph, pd), at))
      edges.push(...Shapes.shift(Shapes.boxEdges(pw, ph, pd), at))
    }
    if (id === "chair") {
      const seat = 4
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) part(3, h - seat, 3, sx * (w / 2 - 1.5), 0, sz * (d / 2 - 1.5))
        part(3, 34, 3, sx * (w / 2 - 1.5), h, -(d / 2 - 1.5)) // back posts, on the counter side
      }
      part(w, seat, d, 0, h - seat, 0)
      part(w - 6, 10, 2, 0, h + 22, -(d / 2 - 1.5)) // top rail
    } else if (id === "toybox") {
      part(w - 3, h - 5, d - 3, 0, 0, 0)
      part(w, 5, d, 0, h - 5, 0) // lid
    } else {
      part(w, h, d, 0, 0, 0)
    }
    return {faces, edges}
  }

  private makeDraggable(block: Block): void {
    const grab = Shapes.child(block.host, "Grab", new vec3(0, block.h / 2, 0))
    const interactable = this.makeTarget(grab, new vec3(block.w, block.h, block.d))
    interactable.enableInstantDrag = true

    let offset: vec3 | null = null
    let grabbedAt: vec3 | null = null
    const onPlane = (e: InteractorEvent): vec3 | null => {
      const origin = e.interactor.startPoint
      const direction = e.interactor.direction
      if (!origin || !direction || direction.y > -0.02) return null
      const planeY = FLOOR_Y + block.h / 2
      return origin.add(direction.uniformScale((planeY - origin.y) / direction.y))
    }
    const move = (e: InteractorEvent) => {
      this.holding = true
      const p = onPlane(e)
      if (!p) return
      const transform = block.host.getTransform()
      if (!offset) {
        offset = transform.getWorldPosition().sub(p)
        grabbedAt = transform.getWorldPosition()
        return
      }
      const next = p.add(offset)
      // Stay on the floor, in front of the counter, near the marked part of the room.
      const x = MathUtils.clamp(next.x, -90, 100)
      const z = MathUtils.clamp(next.z, -(330 - block.d / 2 - 1), -255)
      transform.setWorldPosition(new vec3(x, FLOOR_Y, z))
      // Once the block really moves, nothing may be left standing where it was.
      if (grabbedAt && transform.getWorldPosition().distance(grabbedAt) > 1) this.clearOn(block.id)
    }
    const release = () => {
      offset = null
      grabbedAt = null
      this.holding = false
      this.setHighlight(block.fill, BLOCK_COLOR, 0.2)
      this.onFurnitureReleased()
    }
    interactable.onTriggerStart.add(move)
    interactable.onDragUpdate.add(move)
    interactable.onTriggerEnd.add(release)
    interactable.onTriggerEndOutside.add(release)
    interactable.onTriggerCanceled.add(release)
    interactable.onHoverEnter.add(() => this.setHighlight(block.fill, BLOCK_COLOR, 0.42))
    interactable.onHoverExit.add(() => this.setHighlight(block.fill, BLOCK_COLOR, 0.2))
  }

  private makeTarget(obj: SceneObject, size: vec3): Interactable {
    const collider = obj.createComponent("Physics.ColliderComponent") as ColliderComponent
    const shape = Shape.createBoxShape()
    shape.size = size
    collider.shape = shape
    return obj.createComponent(Interactable.getTypeName()) as Interactable
  }

  private buildCounterAndShelf(): void {
    const board = Shapes.flatMaterial(this.flat, this.tint(BLOCK_COLOR, 0.6))
    Shapes.addVisual(Shapes.child(this.shelf, "Board"), Shapes.polyMesh(Shapes.boxFaces(45, 2, 30)), board, 2)
  }

  private buildMedicineBox(): void {
    const body = Shapes.flatMaterial(this.flat, new vec4(1, 0.95, 0.85, 0.55))
    const cross = Shapes.flatMaterial(this.flat, new vec4(1, 0.45, 0.4, 0.95))
    Shapes.addVisual(Shapes.child(this.medicineBox, "Body"), Shapes.polyMesh(Shapes.boxFaces(16, 8, 10)), body, 3)
    const mark = Shapes.child(this.medicineBox, "Cross", new vec3(4.5, 4, 5.3))
    Shapes.addVisual(mark, Shapes.polyMesh([Shapes.rect(5, 1.6), Shapes.rect(1.6, 5)]), cross, 4)

    this.ringMaterial = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.6))
    this.ring = Shapes.child(this.medicineBox, "Ring", new vec3(0, 4, 6))
    Shapes.addVisual(this.ring, Shapes.polyMesh(Shapes.ringPolys(10, 12)), this.ringMaterial, 5)

    const handMaterial = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.95))
    this.hand = Shapes.child(this.medicineBox, "Handprint", new vec3(-3, 4, 5.6))
    Shapes.addVisual(this.hand, Shapes.polyMesh(Shapes.handPolys()), handMaterial, 8)
    this.hand.enabled = false

    const pinch = Shapes.child(this.medicineBox, "PinchArea", new vec3(0, 4, 0))
    const interactable = this.makeTarget(pinch, new vec3(30, 30, 30))
    interactable.onTriggerStart.add(() => this.onBoxPinched())
    interactable.onHoverEnter.add(() => this.ring.getTransform().setLocalScale(vec3.one().uniformScale(1.15)))
    interactable.onHoverExit.add(() => this.ring.getTransform().setLocalScale(vec3.one()))
  }

  private buildSlider(): void {
    const backing = Shapes.flatMaterial(this.flat, this.tint(BLOCK_COLOR, 0.14))
    Shapes.addVisual(Shapes.child(this.sliderHost, "Backing", new vec3(0, -0.6, -0.8)), Shapes.polyMesh([Shapes.rect(18, 6)]), backing, 9)

    const knobGlow = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.8))
    this.pulse = Shapes.child(this.sliderHost, "HandlePulse", new vec3(-6, 0.6, 0.9))
    Shapes.addVisual(this.pulse, Shapes.polyMesh(Shapes.ringPolys(1.3, 1.7)), knobGlow, 14)
    this.pulse.enabled = false

    const obj = Shapes.child(this.sliderHost, "AgeSlider", new vec3(0, 0.6, 0))
    this.slider = obj.createComponent(Slider.getTypeName()) as Slider
    this.slider.size = new vec3(14, 2.2, 1)
    this.slider.initialize()
    this.slider.resetToValue(0)

    const stopMaterial = Shapes.flatMaterial(this.flat, this.tint(BLOCK_COLOR, 0.8))
    for (const x of [-6, 0, 6]) {
      const stop = Shapes.child(this.sliderHost, "StopRing", new vec3(x, 0.6, 0.8))
      Shapes.addVisual(stop, Shapes.polyMesh(Shapes.ringPolys(1.25, 1.5)), stopMaterial, 13)
    }

    AGES.forEach((age, i) => {
      const t = Shapes.label(this.sliderHost, "Stop" + age, age === 36 ? "36 mo" : "" + age, 88, new vec3((i - 1) * 6, -2.4, 0.5))
      this.sliderValueText.push(t)
    })

    this.slider.onValueChange.add(() => (this.commitPending = true))
    const interactable = obj.getComponent(Interactable.getTypeName()) as Interactable
    if (interactable) {
      interactable.onTriggerStart.add(() => (this.shrinkAt = -1))
      const done = () => (this.commitPending = true)
      interactable.onTriggerEnd.add(done)
      interactable.onTriggerEndOutside.add(done)
      interactable.onTriggerCanceled.add(done)
    }
    this.sliderHost.enabled = false
  }

  private buildTab(): void {
    const obj = Shapes.child(this.tabHost, "AgeTab")
    this.tabButton = obj.createComponent(Button.getTypeName()) as Button
    this.tabButton.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    this.tabButton.size = new vec3(10, 4.5, 1)
    this.tabButton.initialize()
    this.tabText = addContentToElement(obj, {text: "18 mo", textSize: 96})
    this.tabButton.onTriggerUp.add(() => this.openSlider())
    this.tabHost.enabled = false
  }

  private buildLines(): void {
    const box = this.medicineBox.getTransform().getWorldPosition()
    this.promptLine = Shapes.label(this.getSceneObject(), "PromptLine", LINE_PINCH, 340, new vec3(box.x + 12, box.y - 13, box.z))
    const slider = this.sliderHost.getTransform().getWorldPosition()
    this.line = Shapes.label(this.getSceneObject(), "MessageLine", "", 60, new vec3(slider.x + 8, slider.y + 4.6, slider.z))
    this.line.getSceneObject().enabled = false
  }

  private buildArrow(): void {
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.95))
    this.arrow = Shapes.child(this.getSceneObject(), "EdgeArrow")
    const triangle = {points: [new vec3(2.4, 0, 0), new vec3(-1.4, 1.8, 0), new vec3(-1.4, -1.8, 0)]}
    Shapes.addVisual(this.arrow, Shapes.polyMesh([triangle]), material, 30)
    this.arrow.enabled = false
  }

  private buildSound(): void {
    this.camera.getSceneObject().createComponent("Component.AudioListenerComponent")
    const track = requireAsset("../Audio/SoftTap.wav") as AudioTrackAsset
    for (let i = 0; i < 4; i++) {
      const emitter = Shapes.child(this.getSceneObject(), "Tap" + i)
      const audio = emitter.createComponent("Component.AudioComponent") as AudioComponent
      audio.audioTrack = track
      audio.playbackMode = Audio.PlaybackMode.LowLatency
      audio.spatialAudio.enabled = true
      this.taps.push(audio)
    }
  }

  // ---------------------------------------------------------------- input

  private onBoxPinched(): void {
    if (this.picked) return
    this.picked = true
    this.ringMaterial.mainPass.baseColor = this.tint(TEAL, 0.95)
    this.ring.getTransform().setLocalScale(vec3.one())
    this.promptLine.getSceneObject().enabled = false
    this.openSlider()
    this.showRoute(FIRST_PRINT_AFTER_PINCH)
  }

  private openSlider(): void {
    this.tabHost.enabled = false
    this.sliderHost.enabled = true
    this.shrinkAt = -1
  }

  private commitAge(): void {
    const index = Math.round(MathUtils.clamp(this.slider.currentValue, 0, 1) * 2)
    console.log(`[Tiptoe] slider released at ${this.slider.currentValue.toFixed(2)} -> ${AGES[index]} months`)
    if (Math.abs(this.slider.currentValue - index / 2) > 0.001) this.slider.resetToValue(index / 2)
    this.shrinkAt = getTime() + SLIDER_SHRINKS_AFTER
    if (AGES[index] === this.age) return
    this.age = AGES[index]
    this.tabText.text = this.age + " mo"
    // Age change: the old prints clear at once, the new route starts straight away.
    this.clearPrints()
    this.showRoute(START_AFTER_AGE_CHANGE)
  }

  private onFurnitureReleased(): void {
    if (!this.picked) return
    const plan = this.plan()
    if (plan.signature === this.signature) return
    if (plan.steps.length) {
      const hadPrints = this.prints.length > 0
      if (hadPrints) this.fadeOut(FADE, false)
      this.begin(plan, hadPrints ? FADE + PAUSE_AFTER_FADE : PAUSE_AFTER_FADE)
    } else {
      this.noRoute(plan)
    }
  }

  // ---------------------------------------------------------------- route

  private surfaceOf(block: Block): Surface {
    const p = block.host.getTransform().getWorldPosition()
    return {id: block.id, x: p.x, d: -p.z, halfW: block.w / 2, halfD: block.d / 2, h: block.h}
  }

  private plan(): {route: Route; steps: Step[]; signature: string} {
    const surfaces = this.blocks.map((b) => this.surfaceOf(b))
    const p = this.medicineBox.getTransform().getWorldPosition()
    const target: Surface = {id: "box", x: p.x, d: -p.z, halfW: 8, halfD: 5, h: TARGET_HEIGHT}
    const route = findRoute(surfaces, target, this.age, START, this.route.reaches ? this.route.ids : [])
    // A climb that stops short is only shown at 18 months, and only when 24 months would get there,
    // so "Now try 24 months" is never offered for a room with no route.
    const shown = route.reaches || (this.age === 18 && route.ids.length > 0 && findRoute(surfaces, target, 24, START).reaches)
    const steps = shown ? planSteps(route, surfaces, target, START) : []
    const signature = steps.length
      ? route.reaches + ":" + steps.map((s) => `${Math.round(s.x)},${Math.round(s.d)},${s.h}`).join(";")
      : "none"
    return {route: shown ? route : {ids: [], reaches: false}, steps, signature}
  }

  private showRoute(delay: number): void {
    const plan = this.plan()
    if (plan.steps.length) this.begin(plan, delay)
    else this.noRoute(plan)
  }

  private begin(plan: {route: Route; steps: Step[]; signature: string}, delay: number): void {
    this.route = plan.route
    this.signature = plan.signature
    this.steps = plan.steps
    this.nextStep = 0
    this.walking = true
    this.nextAt = getTime() + delay
    this.hand.enabled = false
    this.pulsing = false
    this.say("")
  }

  private noRoute(plan: {route: Route; signature: string}): void {
    this.route = plan.route
    this.signature = plan.signature
    this.walking = false
    this.hand.enabled = false
    this.pulsing = false
    if (this.prints.length) this.fadeOut(SIT_JOIN + SIT_HOLD + SIT_FADE, true)
    this.say(LINE_NO_ROUTE)
  }

  private finishWalk(): void {
    this.walking = false
    if (this.route.reaches) {
      this.hand.enabled = true
    } else {
      this.say(LINE_TRY_24)
      this.pulsing = true
    }
  }

  // ---------------------------------------------------------------- footprints

  private pointFor(step: Step): vec3 {
    // Left and right feet sit either side of the walking line.
    const offset = step.side * 4.5
    return new vec3(step.x + step.headingD * offset, FLOOR_Y + step.h + 0.8, -step.d + step.headingX * offset)
  }

  private land(step: Step): void {
    const obj = Shapes.child(this.printRoot, "Print" + this.prints.length)
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.95))
    const glow = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.22))
    Shapes.addVisual(Shapes.child(obj, "Foot"), Shapes.polyMesh(Shapes.footprintPolys(step.side)), material, 7)
    Shapes.addVisual(Shapes.child(obj, "Glow"), Shapes.polyMesh(Shapes.footprintPolys(step.side, 1.35, -0.2)), glow, 6)
    const transform = obj.getTransform()
    const position = this.pointFor(step)
    transform.setWorldPosition(position)
    transform.setWorldRotation(this.printRotation(step, Math.atan2(-step.headingX, step.headingD)))
    const previous = this.nextStep >= 2 ? this.steps[this.nextStep - 2] : null
    if (previous && previous.on !== step.on) this.addArc(previous, step)
    this.prints.push({obj, material, glow, step})
    this.tap(position)
  }

  private printRotation(step: Step, yaw: number): quat {
    const turn = quat.angleAxis(yaw, vec3.up())
    return step.on === "counter" ? quat.angleAxis(COUNTER_TILT, vec3.right()).multiply(turn) : turn
  }

  private addArc(a: Step, b: Step): void {
    const from = this.pointFor(a)
    const to = this.pointFor(b)
    // Bow away from the middle of the room, on the side of the chair or toy box being climbed.
    const movable = b.on === "counter" ? a.on : b.on
    const block = this.blocks.find((k) => k.id === movable)
    const counterX = this.counter.getTransform().getWorldPosition().x
    const side = block && block.host.getTransform().getWorldPosition().x > counterX ? 1 : -1
    const count = Math.max(7, Math.round(from.distance(to) / 6))
    const dots: Shapes.Poly[] = []
    for (let i = 1; i < count; i++) {
      const t = i / count
      const p = vec3.lerp(from, to, t).add(new vec3(side * ARC_BOW * 4 * t * (1 - t), 0, 0))
      dots.push(Shapes.ellipse(p.x, p.y, 1.4, 1.4, false, p.z))
    }
    const obj = Shapes.child(this.printRoot, "Arc")
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.9))
    Shapes.addVisual(obj, Shapes.polyMesh(dots), material, 7)
    this.arcs.push({obj, material, from: a.on, to: b.on})
  }

  /** The block is moving: drop its prints and arcs at once, so none hang in mid-air. */
  private clearOn(id: string): void {
    let dropped = 0
    const keep = (p: Print) => {
      if (p.step.on !== id) return true
      p.obj.destroy()
      dropped++
      return false
    }
    const keepArc = (a: Arc) => {
      if (a.from !== id && a.to !== id) return true
      a.obj.destroy()
      dropped++
      return false
    }
    this.prints = this.prints.filter(keep)
    this.arcs = this.arcs.filter(keepArc)
    this.fading.forEach((f) => {
      f.prints = f.prints.filter(keep)
      f.arcs = f.arcs.filter(keepArc)
    })
    // With part of the route gone, the release must walk it again even if the block goes back.
    if (dropped) this.signature = "moved"
  }

  private tap(from: vec3): void {
    const audio = this.taps[this.nextEmitter++ % this.taps.length]
    audio.getSceneObject().getTransform().setWorldPosition(from)
    audio.play(1)
    this.tapCount++
  }

  private clearPrints(): void {
    this.prints.forEach((p) => p.obj.destroy())
    this.prints = []
    this.arcs.forEach((a) => a.obj.destroy())
    this.arcs = []
    this.fading.forEach((f) => this.destroyFading(f))
    this.fading = []
  }

  /** Old prints leave the live list at once and fade on their own. sit = sit down first. */
  private fadeOut(duration: number, sit: boolean): void {
    this.fading.push({arcs: this.arcs, prints: this.prints, start: getTime(), duration, sit})
    this.prints = []
    this.arcs = []
  }

  private destroyFading(f: Fading): void {
    f.prints.forEach((p) => p.obj.destroy())
    f.arcs.forEach((a) => a.obj.destroy())
  }

  private updateFading(now: number): void {
    this.fading = this.fading.filter((f) => {
      const t = (now - f.start) / f.duration
      if (t >= 1) {
        this.destroyFading(f)
        return false
      }
      let alpha = 1 - t
      if (f.sit) {
        // The last two feet come together side by side, toes towards the viewer.
        const age = now - f.start
        const join = MathUtils.clamp(age / SIT_JOIN, 0, 1)
        const n = f.prints.length
        for (let i = Math.max(0, n - 2); i < n; i++) {
          const side = i === n - 1 ? 1 : -1
          const last = f.prints[n - 1].step
          const to = new vec3(last.x + side * 4.5, this.pointFor(last).y, -last.d)
          const foot = f.prints[i].obj.getTransform()
          foot.setWorldPosition(vec3.lerp(foot.getWorldPosition(), to, join))
          foot.setWorldRotation(this.printRotation(last, Math.PI))
        }
        alpha = 1 - MathUtils.clamp((age - SIT_JOIN - SIT_HOLD) / SIT_FADE, 0, 1)
      }
      f.prints.forEach((p) => {
        p.material.mainPass.baseColor = this.tint(TEAL, 0.95 * alpha)
        p.glow.mainPass.baseColor = this.tint(TEAL, 0.22 * alpha)
      })
      f.arcs.forEach((a) => (a.material.mainPass.baseColor = this.tint(TEAL, 0.9 * alpha)))
      return true
    })
  }

  // ---------------------------------------------------------------- frame

  private inView(point: vec3): boolean {
    const local = this.camera.getSceneObject().getTransform().getInvertedWorldTransform().multiplyPoint(point)
    if (local.z >= 0) return false
    const screen = this.camera.worldSpaceToScreenSpace(point)
    return screen.x > 0.02 && screen.x < 0.98 && screen.y > 0.01 && screen.y < 0.99
  }

  /** Arrow at the edge of view towards the point, with one tap from that direction. */
  private pointAt(point: vec3 | null, target: string): void {
    if (!point) {
      this.arrow.enabled = false
      this.arrowTarget = ""
      return
    }
    const cameraTransform = this.camera.getSceneObject().getTransform()
    const local = cameraTransform.getInvertedWorldTransform().multiplyPoint(point)
    const angle = Math.atan2(local.y, local.x)
    const edge = new vec3(Math.cos(angle) * 21, Math.sin(angle) * 21, -75)
    const t = this.arrow.getTransform()
    t.setWorldPosition(cameraTransform.getWorldTransform().multiplyPoint(edge))
    t.setWorldRotation(cameraTransform.getWorldRotation().multiply(quat.angleAxis(angle, vec3.forward())))
    this.arrow.enabled = true
    if (this.arrowTarget !== target) {
      this.arrowTarget = target
      this.tap(point)
    }
  }

  private update(): void {
    if (!this.slider) return
    const now = getTime()

    if (this.commitPending && !this.slider.isDragging) {
      this.commitPending = false
      this.commitAge()
    }
    if (this.shrinkAt > 0 && now >= this.shrinkAt && !this.slider.isDragging) {
      this.shrinkAt = -1
      this.sliderHost.enabled = false
      this.tabHost.enabled = true
    }

    let offView: vec3 | null = null
    if (this.walking && !this.holding && now >= this.nextAt) {
      if (this.nextStep >= this.steps.length) {
        this.finishWalk()
      } else {
        const point = this.pointFor(this.steps[this.nextStep])
        // The footprints wait until the user looks there.
        if (this.inView(point)) {
          this.land(this.steps[this.nextStep++])
          this.nextAt = now + PRINT_INTERVAL
        } else {
          offView = point
        }
      }
    }
    const boxPoint = this.medicineBox.getTransform().getWorldPosition().add(new vec3(0, 4, 0))
    let target = "print"
    if (!offView && !this.inView(boxPoint)) {
      offView = boxPoint
      target = "box"
    }
    if (!offView) {
      const lost = this.prints.find((p) => !this.inView(p.obj.getTransform().getWorldPosition()))
      if (lost) {
        offView = lost.obj.getTransform().getWorldPosition()
        target = "landed"
      }
    }
    this.pointAt(offView, target)

    this.updateFading(now)

    if (!this.picked) {
      const glow = 0.45 + 0.3 * Math.sin(now * 2)
      this.ringMaterial.mainPass.baseColor = this.tint(TEAL, glow)
    }
    this.pulse.enabled = this.pulsing
    if (this.pulsing) {
      this.pulse.getTransform().setLocalScale(vec3.one().uniformScale(1 + 0.25 * Math.sin(now * 5)))
    }
  }

  // ---------------------------------------------------------------- helpers

  private say(text: string): void {
    this.line.text = text
    this.line.getSceneObject().enabled = text.length > 0
  }

  private tint(color: vec4, alpha: number): vec4 {
    return new vec4(color.r, color.g, color.b, alpha)
  }

  private setHighlight(material: Material, color: vec4, alpha: number): void {
    material.mainPass.baseColor = this.tint(color, alpha)
  }
}
