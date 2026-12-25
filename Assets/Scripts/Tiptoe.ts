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
// Still in view when the preview camera looks only 12 degrees down (the brief assumes 15).
const START = {x: -55, d: 280} // first floor print: 50 cm in front of the counter
const AGES: Age[] = [18, 24, 36]
const TARGET_HEIGHT = 170

const FIRST_PRINT_AFTER_PINCH = 0.5
const PRINT_INTERVAL = 0.4
const START_AFTER_AGE_CHANGE = 0.3
const FADE = 0.5
const PAUSE_AFTER_FADE = 1.0
const SLIDER_SHRINKS_AFTER = 3.0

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
type Fading = {prints: Print[]; start: number; duration: number; sit: boolean; from: vec3[]; seat: SceneObject | null}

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
    Shapes.addVisual(Shapes.child(host, "Fill"), Shapes.polyMesh(Shapes.boxFaces(w, h, d)), fill, 1)
    Shapes.addVisual(Shapes.child(host, "Edges"), Shapes.polyMesh(Shapes.boxEdges(w, h, d)), edge, 2)
    const front = d / 2 + 1
    // The counter's labels sit high so the blocks in front of it do not hide them.
    const nameAt = movable ? 0.66 : 0.88
    const markedAt = movable ? 0.3 : 0.74
    Shapes.label(host, "Name", name, 170, new vec3(0, h * nameAt, front))
    Shapes.label(host, "Marked", "marked", 130, new vec3(0, h * markedAt, front))

    const block: Block = {id, host, w, h, d, fill}
    if (movable) this.makeDraggable(block)
    return block
  }

  private makeDraggable(block: Block): void {
    const grab = Shapes.child(block.host, "Grab", new vec3(0, block.h / 2, 0))
    const interactable = this.makeTarget(grab, new vec3(block.w, block.h, block.d))
    interactable.enableInstantDrag = true

    let offset: vec3 | null = null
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
        return
      }
      const next = p.add(offset)
      // Stay on the floor, in front of the counter, near the marked part of the room.
      const x = MathUtils.clamp(next.x, -90, 100)
      const z = MathUtils.clamp(next.z, -(330 - block.d / 2 - 1), -255)
      transform.setWorldPosition(new vec3(x, FLOOR_Y, z))
    }
    const release = () => {
      offset = null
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
      const t = Shapes.label(this.sliderHost, "Stop" + age, age === 36 ? "36 mo" : "" + age, 44, new vec3((i - 1) * 6, -2.4, 0.5))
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
    this.tabButton.size = new vec3(6, 3, 1)
    this.tabButton.initialize()
    this.tabText = addContentToElement(obj, {text: "18 mo"})
    this.tabButton.onTriggerUp.add(() => this.openSlider())
    this.tabHost.enabled = false
  }

  private buildLines(): void {
    const box = this.medicineBox.getTransform().getWorldPosition()
    this.promptLine = Shapes.label(this.getSceneObject(), "PromptLine", LINE_PINCH, 170, new vec3(box.x + 12, box.y - 13, box.z))
    const slider = this.sliderHost.getTransform().getWorldPosition()
    this.line = Shapes.label(this.getSceneObject(), "MessageLine", "", 30, new vec3(slider.x + 8, slider.y + 4.6, slider.z))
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
    if (this.prints.length) this.fadeOut(1.4, true)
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
    transform.setWorldRotation(quat.angleAxis(Math.atan2(-step.headingX, step.headingD), vec3.up()))
    this.prints.push({obj, material, glow, step})
    this.tap(position)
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
    this.fading.forEach((f) => this.destroyFading(f))
    this.fading = []
  }

  /** Old prints leave the live list at once and fade on their own. sit = settle down first. */
  private fadeOut(duration: number, sit: boolean): void {
    let seat: SceneObject | null = null
    if (sit) {
      const last = this.prints[this.prints.length - 1].step
      const at = this.pointFor(last)
      seat = Shapes.child(this.printRoot, "Seat")
      const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.6))
      Shapes.addVisual(seat, Shapes.polyMesh([Shapes.ellipse(0, 0, 7, 6, true)]), material, 6)
      seat.getTransform().setWorldPosition(new vec3(last.x, at.y, -last.d + 9))
    }
    this.fading.push({
      prints: this.prints,
      start: getTime(),
      duration,
      sit,
      from: this.prints.map((p) => p.obj.getTransform().getWorldPosition()),
      seat,
    })
    this.prints = []
  }

  private destroyFading(f: Fading): void {
    f.prints.forEach((p) => p.obj.destroy())
    if (f.seat) f.seat.destroy()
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
        // The last two feet come together side by side, then everything fades.
        const settle = MathUtils.clamp(t / 0.45, 0, 1)
        const n = f.prints.length
        const last = f.prints[n - 1].step
        for (let i = Math.max(0, n - 2); i < n; i++) {
          const side = i === n - 1 ? 1 : -1
          const to = new vec3(last.x + side * 4.5, f.from[i].y, -last.d)
          f.prints[i].obj.getTransform().setWorldPosition(vec3.lerp(f.from[i], to, settle))
          f.prints[i].obj.getTransform().setWorldRotation(quat.angleAxis(-side * 0.35 * settle, vec3.up()))
        }
        alpha = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55
      }
      f.prints.forEach((p) => {
        p.material.mainPass.baseColor = this.tint(TEAL, 0.95 * alpha)
        p.glow.mainPass.baseColor = this.tint(TEAL, 0.22 * alpha)
      })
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
