// Tiptoe: shows how a toddler could climb the room's own surfaces to something you put up high.
// Design: devpost/design-brief.md. Level surfaces are found with World Query; nothing is recognised.
// "Moving furniture" is a pinch: the stand-in dims the surface and leaves it out of the route.
import {IK} from "InteractionKit.lspkg/IK"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorInputType, InteractorTriggerType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {Age, Item, Route, Step, Top, findRoute, nearest, planSteps, walkEnd} from "./RouteLogic"
import {CELL, Found, Grid, SAME_HEIGHT, floorOf} from "./Surfaces"
import * as Shapes from "./Shapes"

const AGES: Age[] = [18, 24, 36]
const RANGE = 800
const RAYS_PER_FRAME = 80
/** No answer until the scan this close to the spot (cm) has held still for this long (s). */
const SETTLE_RADIUS = 100
const SETTLE_SECONDS = 1
const RAY_GRID = 24
/** Hit normal within about 25 degrees of straight up counts as level. */
const MIN_UP = 0.9
const REGROUP_EVERY = 0.25
const GLOW_SECONDS = 1.0
const FIRST_PRINT_AFTER_PINCH = 0.4
const PRINT_INTERVAL = 0.4
const FADE = 0.5
const START_AFTER_CHANGE = 0.6
/** The item's ring is 20 cm across; its pinch area matches. */
const ITEM_RADIUS = 10
const LIFT = 8
/** The display is narrower than the camera image: closer to an edge than this is out of view. */
const ITEM_MARGIN_X = 0.09
const ITEM_MARGIN_Y = 0.04
/** Twice the size the line was first drawn at. */
const LINE_SIZE = 106
/** The age control and its line: placed this far ahead and below eye level. */
const PANEL_AHEAD = 75
const PANEL_DROP = 8
/** Panel extent round the slider (cm): the line above it, the age labels below. */
const PANEL_TOP = 7.5
const PANEL_BOTTOM = -5
const PANEL_HALF_WIDTH = 23
/** The same without the line. */
const PANEL_SLIDER_TOP = 3
const PANEL_SLIDER_HALF_WIDTH = 11
const LINE_Y = 5.2
/** Stop positions along the slider, matching the knob's travel. */
const STOP_X = 6

export const LINE_LOOK = "Look around, including the floor"
export const LINE_PINCH = "Pinch a spot to hide something"
export const LINE_NEW_SPOT = "Pinch a new spot."
export const LINE_LOOKING = "Looking..."
export const LINE_NO_ROUTE = "No route found in what you scanned"
export const LINE_FROM_FLOOR = "Within reach from the floor."
export const LINE_MOVE = "Move this away"
export const LINE_MOVED = "Moved away"

const TEAL = new vec4(0.45, 1.0, 0.9, 1)
const PALE = new vec4(0.6, 0.75, 1.0, 1)

/** looking = still finding the floor, ready = waiting for the first hide. */
export type Phase = "looking" | "ready" | "hidden" | "relocating"

export type SurfaceInfo = {id: number; h: number; moved: boolean; cells: {x: number; z: number}[]; foundAt: number}

type Print = {obj: SceneObject; material: Material; step: Step}
type Fading = {prints: Print[]; start: number}
type Glow = {obj: SceneObject; material: Material; start: number}
type Outline = {
  obj: SceneObject
  material: Material
  key: string
  visual: RenderMeshVisual
  label: Text
  target: SceneObject
}
type Press = {onTarget: boolean; start: vec3; direction: vec3}

@component
export class Tiptoe extends BaseScriptComponent {
  @input camera: Camera
  @input flat: Material

  private session: HitTestSession
  private grid = new Grid()
  private found: Found[] = []
  private floorY: number | null = null
  private ray = 0
  private nextRegroup = 0
  private foundAt = new Map<number, number>()
  private glows: Glow[] = []
  private outlines = new Map<number, Outline>()

  private state: Phase = "looking"
  private age: Age = 18
  private route: Route = {kind: "none", ids: []}
  private itemSpot: vec3 | null = null
  private itemNormal: vec3 = vec3.up()
  /** Hidden, but the scan round the spot is still filling in: no answer yet. */
  private pending = false
  private floorChangedAt = 0
  /** When the last answer was given: the pinch itself, or the moment the scan settled. */
  answeredAt = 0

  private steps: Step[] = []
  /** Where the user stood when the route was worked out. */
  private solvedFrom = {x: 0, z: 0}
  private nextStep = 0
  private walking = false
  private nextAt = 0
  private prints: Print[] = []
  private fading: Fading[] = []

  private item: SceneObject
  private itemRing: SceneObject
  private itemCore: SceneObject
  private panelBase = vec3.zero()
  private stops: {material: Material; label: Text}[] = []
  private hand: SceneObject
  private line: Text
  private arrow: SceneObject
  private arrowTarget = ""
  private sliderHost: SceneObject
  private slider: Slider
  private commitPending = false
  private moveHost: SceneObject
  private moveTarget = 0

  private presses = new Map<object, Press>()
  private taps: AudioComponent[] = []
  private nextEmitter = 0

  // ---------------------------------------------------------------- state read by the LEAF scenarios

  tapCount = 0
  startedAt = 0
  /** Ids of every surface that has glowed. */
  glowed: number[] = []
  printObject(index: number): SceneObject {
    return this.prints[index].obj
  }
  get phase(): Phase {
    return this.state
  }
  get currentAge(): Age {
    return this.age
  }
  get routeKind(): string {
    return this.pending ? "looking" : this.route.kind
  }
  get routeIds(): number[] {
    return this.route.ids.slice()
  }
  get floorHeight(): number | null {
    return this.floorY
  }
  get isWalking(): boolean {
    return this.walking || this.pending
  }
  get printCount(): number {
    return this.prints.length
  }
  printSteps(): Step[] {
    return this.prints.map((p) => p.step)
  }
  printPositions(): vec3[] {
    return this.prints.map((p) => p.obj.getTransform().getWorldPosition())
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
  get sliderVisible(): boolean {
    return this.sliderHost.enabled
  }
  get itemPosition(): vec3 | null {
    return this.itemSpot
  }
  get glowCount(): number {
    return this.glows.length
  }
  surfaceList(): SurfaceInfo[] {
    return this.found.map((s) => ({
      id: s.id,
      h: this.floorY === null ? 0 : s.y - this.floorY,
      moved: s.moved,
      cells: s.cells,
      foundAt: this.foundAt.get(s.id) || 0,
    }))
  }

  // ---------------------------------------------------------------- setup

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.build())
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  private build(): void {
    this.buildItem()
    this.buildSlider()
    this.buildMoveButton()
    this.buildLine()
    this.buildArrow()
    this.buildSound()
    const module = require("LensStudio:WorldQueryModule") as WorldQueryModule
    this.session = module.createHitTestSession()
    this.session.start()
    this.startedAt = getTime()
  }

  private makeTarget(obj: SceneObject, shape: Shape): Interactable {
    const collider = obj.createComponent("Physics.ColliderComponent") as ColliderComponent
    collider.fitVisual = false
    collider.shape = shape
    return obj.createComponent(Interactable.getTypeName()) as Interactable
  }

  private box(size: vec3): Shape {
    const shape = Shape.createBoxShape()
    shape.size = size
    return shape
  }

  private buildItem(): void {
    this.item = Shapes.child(this.getSceneObject(), "Item")
    // Drawn over everything, so nothing in the room or the Lens can hide the item.
    const solid = (color: vec4) => {
      const material = Shapes.flatMaterial(this.flat, color)
      material.mainPass.depthTest = false
      return material
    }
    this.itemRing = Shapes.child(this.item, "Ring")
    Shapes.addVisual(this.itemRing, Shapes.polyMesh(Shapes.ringPolys(8, ITEM_RADIUS)), solid(this.tint(TEAL, 1)), 50)
    this.itemCore = Shapes.child(this.item, "Core")
    const core = solid(new vec4(1, 0.95, 0.75, 1))
    Shapes.addVisual(this.itemCore, Shapes.polyMesh([Shapes.ellipse(0, 0, 4, 4, false)]), core, 51)

    this.hand = Shapes.child(this.item, "Handprint", new vec3(0, -0.8, 0.5))
    this.hand.getTransform().setLocalScale(vec3.one().uniformScale(1.5))
    Shapes.addVisual(this.hand, Shapes.polyMesh(Shapes.handPolys()), solid(this.tint(TEAL, 1)), 52)
    this.hand.enabled = false

    const sphere = Shape.createSphereShape()
    sphere.radius = ITEM_RADIUS
    const interactable = this.makeTarget(Shapes.child(this.item, "ItemTarget"), sphere)
    interactable.onTriggerEnd.add(() => this.onItemPinched())
    interactable.onHoverEnter.add(() => this.itemRing.getTransform().setLocalScale(vec3.one().uniformScale(1.3)))
    interactable.onHoverExit.add(() => this.itemRing.getTransform().setLocalScale(vec3.one()))
    this.item.enabled = false
  }

  private buildSlider(): void {
    this.sliderHost = Shapes.child(this.getSceneObject(), "AgeSliderPanel")
    const backing = Shapes.flatMaterial(this.flat, this.tint(PALE, 0.16))
    Shapes.addVisual(Shapes.child(this.sliderHost, "Backing", new vec3(0, -0.8, -0.8)), Shapes.polyMesh([Shapes.rect(19, 8)]), backing, 40)

    const obj = Shapes.child(this.sliderHost, "AgeSlider", new vec3(0, 0.6, 0))
    this.slider = obj.createComponent(Slider.getTypeName()) as Slider
    this.slider.size = new vec3(14, 2.2, 1)
    this.slider.initialize()
    this.slider.resetToValue(0)

    // Three upright marks on the track, one per age.
    AGES.forEach((age, i) => {
      const x = (i - 1) * STOP_X
      const stop = Shapes.child(this.sliderHost, "StopMark", new vec3(x, 0.6, 1.2))
      const material = Shapes.flatMaterial(this.flat, this.tint(PALE, 0.7))
      Shapes.addVisual(stop, Shapes.polyMesh([Shapes.rect(0.7, 3.2)]), material, 43)
      const label = Shapes.label(this.sliderHost, "Stop" + age, age === 36 ? "36 mo" : "" + age, 96, new vec3(x, -2.8, 0.5))
      this.stops.push({material, label})
    })
    this.lightStop()

    const commit = () => (this.commitPending = true)
    this.slider.onValueChange.add(commit)
    const interactable = obj.getComponent(Interactable.getTypeName()) as Interactable
    interactable.onTriggerEnd.add(commit)
    interactable.onTriggerEndOutside.add(commit)
    interactable.onTriggerCanceled.add(commit)
    this.sliderHost.enabled = false
  }

  private buildMoveButton(): void {
    this.moveHost = Shapes.child(this.getSceneObject(), "MoveButtonHost")
    const obj = Shapes.child(this.moveHost, "MoveButton")
    const button = obj.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    button.size = new vec3(24, 6, 1)
    button.initialize()
    addContentToElement(obj, {text: LINE_MOVE, textSize: 96})
    button.onTriggerUp.add(() => this.moveAway())
    this.moveHost.enabled = false
  }

  private buildLine(): void {
    this.line = Shapes.label(this.getSceneObject(), "MessageLine", LINE_LOOK, LINE_SIZE, vec3.zero())
  }

  private buildArrow(): void {
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.95))
    this.arrow = Shapes.child(this.getSceneObject(), "EdgeArrow")
    const triangle = {points: [new vec3(2.4, 0, 0), new vec3(-1.4, 1.8, 0), new vec3(-1.4, -1.8, 0)]}
    Shapes.addVisual(this.arrow, Shapes.polyMesh([triangle]), material, 60)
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

  // ---------------------------------------------------------------- scanning

  private eye(): vec3 {
    return this.camera.getSceneObject().getTransform().getWorldPosition()
  }

  private scan(): void {
    const eye = this.eye()
    for (let i = 0; i < RAYS_PER_FRAME; i++) {
      // Walk a jittered grid across the view so repeats fill the gaps.
      this.ray = (this.ray + 53) % (RAY_GRID * RAY_GRID)
      const u = ((this.ray % RAY_GRID) + Math.random()) / RAY_GRID
      const v = (Math.floor(this.ray / RAY_GRID) + Math.random()) / RAY_GRID
      const through = this.camera.screenSpaceToWorldSpace(new vec2(u, v), 100)
      const end = eye.add(through.sub(eye).normalize().uniformScale(RANGE))
      this.session.hitTest(eye, end, (hit) => {
        // Walls are not level, so they are never climbing steps.
        if (hit && hit.normal.y >= MIN_UP) this.grid.add(hit.position.x, hit.position.y, hit.position.z, getTime())
      })
    }
  }

  private regroup(): void {
    this.found = this.grid.surfaces()
    const floor = floorOf(this.found)
    // A lower large surface found later takes over as the floor.
    const floorMoved = floor !== null && this.floorY !== null && Math.abs(floor.y - this.floorY) > SAME_HEIGHT
    if (floor && (floorMoved || this.floorY === null)) this.floorChangedAt = getTime()
    if (floor) this.floorY = floor.y
    for (const s of this.found) {
      if (!s.isNew) continue
      this.foundAt.set(s.id, getTime())
      this.glow(s)
    }
    this.drawOutlines()
    if (this.state === "looking" && this.floorY !== null && this.raised().length > 0) this.state = "ready"
    // Every height is measured from the floor, so a new floor means starting the answer again.
    if (floorMoved && this.state === "hidden") this.ask(START_AFTER_CHANGE)
  }

  private raised(): Top[] {
    return this.tops().filter((s) => s.h > 3)
  }

  private tops(): Top[] {
    const floor = this.floorY
    if (floor === null) return []
    return this.found.map((s) => ({id: s.id, h: s.y - floor, cells: s.cells, moved: s.moved}))
  }

  private cellQuads(s: Found, inset: number): Shapes.Poly[] {
    const r = CELL / 2 - inset
    return s.cells.slice(0, 1500).map((c) => ({
      points: [
        new vec3(c.x - r, s.y + 0.5, c.z + r),
        new vec3(c.x + r, s.y + 0.5, c.z + r),
        new vec3(c.x + r, s.y + 0.5, c.z - r),
        new vec3(c.x - r, s.y + 0.5, c.z - r),
      ],
    }))
  }

  private glow(s: Found): void {
    this.glowed.push(s.id)
    const obj = Shapes.child(this.getSceneObject(), "Glow" + s.id)
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.45))
    Shapes.addVisual(obj, Shapes.polyMesh(this.cellQuads(s, 1)), material, 2)
    this.glows.push({obj, material, start: getTime()})
  }

  private updateGlows(now: number): void {
    this.glows = this.glows.filter((g) => {
      const t = (now - g.start) / GLOW_SECONDS
      if (t >= 1) {
        g.obj.destroy()
        return false
      }
      g.material.mainPass.baseColor = this.tint(TEAL, 0.45 * (1 - t * t))
      return true
    })
  }

  // ---------------------------------------------------------------- moved-away surfaces

  /** Faint outline and "Moved away" over each dimmed surface; pinching it brings it back. */
  private drawOutlines(): void {
    const moved = new Set<number>()
    for (const s of this.found) {
      if (!s.moved) continue
      moved.add(s.id)
      const key = s.cells.length + ":" + Math.round(s.y)
      let outline = this.outlines.get(s.id)
      if (!outline) this.outlines.set(s.id, (outline = this.outline(s.id)))
      if (!outline.obj.enabled) outline.material.mainPass.baseColor = this.tint(PALE, 0.5)
      if (!outline.obj.enabled || outline.key !== key) this.shapeOutline(outline, s, key)
      outline.obj.enabled = true
    }
    // Outlines are hidden and kept, never destroyed: one may be in the middle of being pinched.
    this.outlines.forEach((o, id) => {
      if (!moved.has(id)) o.obj.enabled = false
    })
  }

  private outline(id: number): Outline {
    const obj = Shapes.child(this.getSceneObject(), "Moved" + id)
    obj.enabled = false
    const material = Shapes.flatMaterial(this.flat, this.tint(PALE, 0.5))
    const visual = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mainMaterial = material
    visual.renderOrder = 3
    const label = Shapes.label(obj, "MovedLabel", LINE_MOVED, 72, vec3.zero())
    const target = Shapes.child(obj, "MovedTarget" + id)
    const interactable = this.makeTarget(target, this.box(vec3.one()))
    interactable.onTriggerEnd.add(() => this.restore(id))
    interactable.onHoverEnter.add(() => (material.mainPass.baseColor = this.tint(PALE, 0.95)))
    interactable.onHoverExit.add(() => (material.mainPass.baseColor = this.tint(PALE, 0.5)))
    return {obj, material, key: "", visual, label, target}
  }

  /** Fits the outline, label and pinch box to the surface as it is now. */
  private shapeOutline(outline: Outline, s: Found, key: string): void {
    outline.key = key
    const has = new Set(s.cells.map((c) => Math.round(c.x) + "," + Math.round(c.z)))
    const strips: Shapes.Poly[] = []
    const y = s.y + 0.8
    const h = CELL / 2
    for (const c of s.cells) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (has.has(Math.round(c.x + dx * CELL) + "," + Math.round(c.z + dz * CELL))) continue
        const at = (along: number, out: number) =>
          new vec3(c.x + dx * out + dz * along, y, c.z + dz * out + dx * along)
        strips.push({points: [at(-h, h), at(h, h), at(h, h - 1.5), at(-h, h - 1.5)]})
      }
    }
    outline.visual.mesh = Shapes.polyMesh(strips)

    // The label sits over a square that is really part of the surface.
    const mean = (f: (c: {x: number; z: number}) => number) => s.cells.reduce((n, c) => n + f(c), 0) / s.cells.length
    const top = {id: s.id, h: 0, cells: s.cells, moved: true}
    const middle = nearest(top, {x: mean((c) => c.x), z: mean((c) => c.z)}).cell
    const at = new vec3(middle.x, s.y + 9, middle.z)
    outline.label.getSceneObject().getTransform().setWorldPosition(at)
    this.face(outline.label.getSceneObject(), at)

    const xs = s.cells.map((c) => c.x)
    const zs = s.cells.map((c) => c.z)
    const size = new vec3(Math.max(...xs) - Math.min(...xs) + CELL, 8, Math.max(...zs) - Math.min(...zs) + CELL)
    outline.target.getTransform().setWorldPosition(new vec3((Math.max(...xs) + Math.min(...xs)) / 2, s.y, (Math.max(...zs) + Math.min(...zs)) / 2))
    const collider = outline.target.getComponent("Physics.ColliderComponent") as ColliderComponent
    collider.shape = this.box(size)
  }

  private moveAway(): void {
    this.moveHost.enabled = false
    const id = this.moveTarget
    if (!id || this.state !== "hidden") return
    this.grid.setMoved(id, true)
    this.surfacesChanged()
  }

  private restore(id: number): void {
    this.grid.setMoved(id, false)
    // While picking a new spot, a pinch on a dimmed surface is a hide, handled by onItemHidden.
    this.surfacesChanged()
  }

  private surfacesChanged(): void {
    this.regroup()
    if (this.state === "hidden" && !this.pending) this.replan(START_AFTER_CHANGE)
  }

  // ---------------------------------------------------------------- pinching

  /** A pinch that lands on no control is a pinch on the room itself. */
  private watchPinches(): void {
    for (const interactor of IK.InteractionManager.getInteractorsByType(InteractorInputType.All)) {
      const down = (interactor as any).enabled !== false && interactor.currentTrigger !== InteractorTriggerType.None
      let press = this.presses.get(interactor)
      if (down) {
        const start = interactor.startPoint
        const direction = interactor.direction
        if (!press) {
          if (!start || !direction) continue
          press = {onTarget: false, start, direction}
          this.presses.set(interactor, press)
        }
        if (interactor.currentInteractable) press.onTarget = true
        if (start && direction) {
          press.start = start
          press.direction = direction
        }
      } else if (press) {
        this.presses.delete(interactor)
        if (!press.onTarget) this.onRoomPinched(press.start, press.direction)
      }
    }
  }

  private onRoomPinched(start: vec3, direction: vec3): void {
    this.moveHost.enabled = false
    // Only the first hide and a new spot use the room; any other surface does nothing.
    if (this.state !== "ready" && this.state !== "relocating") return
    const end = start.add(direction.normalize().uniformScale(RANGE))
    this.session.hitTest(start, end, (hit) => {
      if (hit && (this.state === "ready" || this.state === "relocating")) this.hide(hit.position, hit.normal)
    })
  }

  private hide(spot: vec3, normal: vec3): void {
    const first = this.state === "ready"
    this.itemSpot = spot
    this.itemNormal = normal
    this.state = "hidden"
    this.placeItem(0)
    this.item.enabled = true
    this.say("")
    // Hiding on a moved-away surface brings that surface back.
    const holder = this.holder()
    if (holder && holder.moved) {
      this.grid.setMoved(holder.id, false)
      this.regroup()
    }
    this.placeSlider()
    this.route = {kind: "none", ids: []}
    if (first) this.slider.resetToValue(0)
    this.ask(FIRST_PRINT_AFTER_PINCH)
  }

  /** The surface the item is sitting on, if any. */
  private holder(): Found | null {
    const p = this.itemSpot
    if (!p) return null
    for (const s of this.found) {
      if (Math.abs(s.y - p.y) > 6) continue
      if (nearest({id: s.id, h: 0, cells: s.cells, moved: false}, {x: p.x, z: p.z}).distance <= 8) return s
    }
    return null
  }

  private onItemPinched(): void {
    if (this.state === "hidden") {
      this.state = "relocating"
      this.pending = false
      this.walking = false
      this.moveHost.enabled = false
      this.hand.enabled = false
      this.fadeOut()
      this.placeItem(LIFT)
      this.say(LINE_NEW_SPOT)
    } else if (this.state === "relocating") {
      this.state = "hidden"
      this.placeItem(0)
      this.say("")
      this.ask(FIRST_PRINT_AFTER_PINCH)
    }
  }

  private face(obj: SceneObject, at: vec3): void {
    const toEye = this.eye().sub(at)
    obj.getTransform().setWorldRotation(quat.lookAt(toEye.normalize(), vec3.up()))
    const scale = Math.max(1, toEye.length / 130)
    obj.getTransform().setWorldScale(vec3.one().uniformScale(scale))
  }

  private placeItem(lift: number): void {
    this.item.getTransform().setWorldPosition(this.itemSpot!.add(new vec3(0, lift, 0)))
    this.faceItem()
  }

  private faceItem(): void {
    const t = this.item.getTransform()
    t.setWorldRotation(quat.lookAt(this.eye().sub(t.getWorldPosition()).normalize(), vec3.up()))
    this.itemCore.enabled = !this.hand.enabled
  }

  /** Ahead and a little below eye level, then it stays put unless it would cover the item. */
  private placeSlider(): void {
    const camera = this.camera.getSceneObject().getTransform()
    const eye = camera.getWorldPosition()
    const back = camera.getWorldRotation().multiplyVec3(vec3.forward())
    const flat = new vec3(-back.x, 0, -back.z).normalize()
    this.panelBase = eye.add(flat.uniformScale(PANEL_AHEAD)).add(new vec3(0, -PANEL_DROP, 0))
    this.sliderHost.enabled = true
    this.layoutPanel()
  }

  /**
   * Keeps the line and age control clear of the item from wherever the user stands, by sliding
   * them up or down from where they were put. Of the heights that leave the item free and stay
   * between eye level and the lap, takes the one that covers the fewest footprints.
   */
  private layoutPanel(): void {
    const eye = this.eye()
    const base = this.panelBase
    const reach = Math.hypot(base.x - eye.x, base.z - eye.z)
    const lined = this.line.getSceneObject().enabled
    const top = lined ? PANEL_TOP : PANEL_SLIDER_TOP
    const half = lined ? PANEL_HALF_WIDTH : PANEL_SLIDER_HALF_WIDTH
    const item = this.item.enabled ? this.item.getTransform().getWorldPosition() : null
    const prints = this.steps.map((step) => this.pointFor(step))
    let best = base
    let bestCost = Infinity
    for (let i = 0; i <= 80; i++) {
      // 0, 1 up, 1 down, 2 up ... 40 cm each way.
      const dy = (i % 2 ? 1 : -1) * Math.ceil(i / 2)
      const at = base.add(new vec3(0, dy, 0))
      const out = eye.sub(at).normalize()
      const right = vec3.up().cross(out).normalize()
      const up = out.cross(right)
      // Does the line of sight to the point cross the panel, or pass within r of it?
      const covers = (point: vec3, radius: number) => {
        const ray = point.sub(eye)
        const t = at.sub(eye).dot(out) / ray.dot(out)
        if (!(t > 0)) return false
        const hit = eye.add(ray.uniformScale(t)).sub(at)
        const r = radius * t
        return Math.abs(hit.dot(right)) < half + r && hit.dot(up) > PANEL_BOTTOM - r && hit.dot(up) < top + r
      }
      const high = at.y + PANEL_TOP - eye.y > 0.035 * reach
      const low = at.y + PANEL_BOTTOM - eye.y < -0.75 * reach
      let cost = Math.abs(dy) * 0.02 + (high || low ? 100 : 0)
      if (item && covers(item, ITEM_RADIUS + 2)) cost += 1000
      if (this.arrow.enabled && covers(this.arrow.getTransform().getWorldPosition(), 4)) cost += 500
      for (const print of prints) if (covers(print, 8)) cost += 1
      if (cost < bestCost) {
        bestCost = cost
        best = at
      }
    }
    const t = this.sliderHost.getTransform()
    t.setWorldPosition(best)
    t.setWorldRotation(quat.lookAt(eye.sub(best).normalize(), vec3.up()))
  }

  private commitAge(): void {
    const index = Math.round(MathUtils.clamp(this.slider.currentValue, 0, 1) * 2)
    if (Math.abs(this.slider.currentValue - index / 2) > 0.001) this.slider.resetToValue(index / 2)
    if (AGES[index] === this.age) return
    this.age = AGES[index]
    this.lightStop()
    if (this.state === "hidden" && !this.pending) this.replan(START_AFTER_CHANGE)
  }

  /** The chosen age's mark and number are bright teal; the others are dim. */
  private lightStop(): void {
    this.stops.forEach((stop, i) => {
      const chosen = AGES[i] === this.age
      stop.material.mainPass.baseColor = chosen ? this.tint(TEAL, 1) : this.tint(PALE, 0.55)
      stop.label.textFill.color = chosen ? TEAL : new vec4(0.75, 0.8, 0.9, 1)
    })
  }

  // ---------------------------------------------------------------- route

  private itemAboveFloor(): Item {
    const p = this.itemSpot!
    const n = this.itemNormal
    const facing = n.y < MIN_UP ? {x: n.x, z: n.z} : undefined
    return {x: p.x, z: p.z, h: p.y - this.floorY!, facing}
  }

  /** Has the scan round the spot, and the floor, stopped changing? */
  private settled(): boolean {
    const since = getTime() - SETTLE_SECONDS
    const p = this.itemSpot!
    return this.floorChangedAt <= since && this.grid.settled(p.x, p.z, SETTLE_RADIUS, since)
  }

  /** Answer now if the scan has settled; otherwise say "Looking..." and give none yet. */
  private ask(delay: number): void {
    this.pending = !this.settled()
    if (!this.pending) return this.replan(delay)
    this.fadeOut()
    this.walking = false
    this.moveHost.enabled = false
    this.hand.enabled = false
    this.say(LINE_LOOKING)
  }

  /** As the scan fills in: give the waiting answer, or replace one that no longer holds. */
  private recheck(): void {
    if (this.state !== "hidden" || !this.settled()) return
    if (this.pending) {
      this.pending = false
      return this.replan(START_AFTER_CHANGE)
    }
    const shownFrom = this.solvedFrom
    const now = this.solve()
    this.solvedFrom = shownFrom
    if (now.kind !== this.route.kind || now.ids.join() !== this.route.ids.join()) this.replan(START_AFTER_CHANGE)
  }

  private solve(): Route {
    const eye = this.eye()
    const current = this.route.kind === "climb" ? this.route.ids : []
    this.solvedFrom = {x: eye.x, z: eye.z}
    return findRoute(this.tops(), this.itemAboveFloor(), this.age, this.solvedFrom, current)
  }

  /** The old prints fade and the new result starts. */
  private replan(delay: number): void {
    if (!this.itemSpot || this.floorY === null) return
    this.fadeOut()
    this.moveHost.enabled = false
    this.hand.enabled = false
    const item = this.itemAboveFloor()
    this.answeredAt = getTime()
    this.route = this.solve()
    this.steps = []
    this.nextStep = 0
    this.walking = this.route.kind !== "none"
    this.nextAt = getTime() + delay
    if (this.route.kind === "none") this.say(LINE_NO_ROUTE)
    else this.say("")
    console.log(`[Tiptoe] item ${item.h.toFixed(0)} cm up, ${this.age} months: ${this.route.kind} ${this.route.ids.join(">")}`)
  }

  /** A floor spot in view to start from, far enough from the goal to leave a walk. */
  private obstacles(): {x: number; z: number}[] {
    return this.grid.raised(this.floorY! + 8, this.floorY! + 90)
  }

  private startSpot(): {x: number; z: number} | null {
    const floorY = this.floorY!
    const eye = this.eye()
    const tops = this.tops()
    const first = this.route.kind === "climb" ? tops.find((s) => s.id === this.route.ids[0]) : null
    const low = tops.filter((s) => !s.moved && s.h > 3)
    // A walk along the floor should not cross a chair or stool on the way.
    const obstacles = this.obstacles()
    const end = first ? null : walkEnd(tops, this.itemAboveFloor(), this.solvedFrom, obstacles)
    const inTheWay = (from: {x: number; z: number}) => {
      if (!end) return 0
      const dx = end.x - from.x
      const dz = end.z - from.z
      const length = dx * dx + dz * dz || 1
      return obstacles.filter((o) => {
        const k = MathUtils.clamp(((o.x - from.x) * dx + (o.z - from.z) * dz) / length, 0, 1)
        return Math.hypot(from.x + dx * k - o.x, from.z + dz * k - o.z) < 12
      }).length
    }
    // Nothing is hidden behind furniture on the display, so prints behind a chair look to be on it.
    const square = (x: number, z: number) => Math.floor(x / 10) + "," + Math.floor(z / 10)
    const raisedSquares = new Set(obstacles.map((o) => square(o.x, o.z)))
    const behind = (x: number, z: number) => {
      for (let t = 0.3; t < 0.98; t += 0.03) {
        const h = eye.y + (floorY - eye.y) * t - floorY
        if (h > 8 && h < 90 && raisedSquares.has(square(eye.x + (x - eye.x) * t, eye.z + (z - eye.z) * t))) return true
      }
      return false
    }
    // Footprints read as feet when the walk crosses the view, not when it runs straight along it.
    const awkward = (from: {x: number; z: number}) => {
      if (!end) return 0
      const dx = end.x - from.x
      const dz = end.z - from.z
      const vx = end.x - eye.x
      const vz = end.z - eye.z
      const along = Math.abs(dx * vx + dz * vz) / (Math.hypot(dx, dz) * Math.hypot(vx, vz) || 1)
      let hidden = 0
      for (let i = 0; i < 6; i++) if (behind(from.x + (dx * i) / 6, from.z + (dz * i) / 6)) hidden++
      return along * 150 + hidden * 80
    }
    let best: {x: number; z: number} | null = null
    let bestScore = Infinity
    for (const s of tops) {
      if (s.h > 3) continue
      for (const c of s.cells) {
        const covered = low.some((t) => t.h < 80 && t.cells.some((k) => k.x === c.x && k.z === c.z))
        if (covered || !this.inView(new vec3(c.x, floorY + 1, c.z), 0.08)) continue
        const to = end || this.itemSpot!
        const goal = first ? nearest(first, c).distance : Math.hypot(c.x - to.x, c.z - to.z)
        // Closest to the user, but with about 1.5 m to walk where the view allows it.
        const score = Math.hypot(c.x - eye.x, c.z - eye.z) + Math.max(0, 150 - goal) * 4 + inTheWay(c) * 30 + awkward(c)
        if (score < bestScore) {
          bestScore = score
          best = c
        }
      }
    }
    return best
  }

  private pointFor(step: Step): vec3 {
    // Left and right feet sit either side of the walking line.
    const offset = step.side * 4.5
    return new vec3(step.x - step.headingZ * offset, this.floorY! + step.h + 0.8, step.z + step.headingX * offset)
  }

  /** Lays the next print when its time comes and it is in view. Returns the spot to point to, if not. */
  private walk(now: number): vec3 | null {
    if (!this.walking || now < this.nextAt) return null
    if (!this.steps.length) {
      const start = this.startSpot()
      // No floor in view: the arrow points down and the walk waits.
      if (!start) return this.eye().add(new vec3(0, -100, 0))
      const item = this.itemAboveFloor()
      this.steps = planSteps(this.route, this.tops(), item, start, this.obstacles(), this.solvedFrom)
      // The scan has moved on since the answer: ask again rather than wait for ever.
      if (!this.steps.length) {
        this.replan(START_AFTER_CHANGE)
        return null
      }
    }
    if (this.nextStep >= this.steps.length) {
      this.walking = false
      this.hand.enabled = true
      if (this.route.kind === "floor") this.say(LINE_FROM_FLOOR)
      return null
    }
    const point = this.pointFor(this.steps[this.nextStep])
    // The footprints wait until the user looks there.
    if (!this.inView(point, 0.02)) return point
    this.land(this.steps[this.nextStep++])
    this.nextAt = now + PRINT_INTERVAL
    return null
  }

  // ---------------------------------------------------------------- footprints

  private land(step: Step): void {
    const obj = Shapes.child(this.getSceneObject(), "Print" + this.prints.length)
    const material = Shapes.flatMaterial(this.flat, this.tint(TEAL, 0.95))
    Shapes.addVisual(Shapes.child(obj, "Foot"), Shapes.polyMesh(Shapes.footprintPolys(step.side)), material, 7)
    const position = this.pointFor(step)
    obj.getTransform().setWorldPosition(position)
    obj.getTransform().setWorldRotation(quat.angleAxis(Math.atan2(-step.headingX, -step.headingZ), vec3.up()))
    this.prints.push({obj, material, step})
    this.tap(position)

    // Steps on furniture can be pinched; the surface holding the item can't be moved away.
    const holder = this.holder()
    if (step.on === 0 || (holder && holder.id === step.on)) return
    const interactable = this.makeTarget(Shapes.child(obj, "StepTarget"), this.box(new vec3(18, 10, 18)))
    interactable.onTriggerEnd.add(() => this.showMoveButton(step, position))
    interactable.onHoverEnter.add(() => obj.getTransform().setLocalScale(vec3.one().uniformScale(1.35)))
    interactable.onHoverExit.add(() => obj.getTransform().setLocalScale(vec3.one()))
  }

  private showMoveButton(step: Step, above: vec3): void {
    if (this.state !== "hidden") return
    this.moveTarget = step.on
    const at = above.add(new vec3(0, 20, 0))
    this.moveHost.getTransform().setWorldPosition(at)
    this.face(this.moveHost, at)
    this.moveHost.enabled = true
  }

  private tap(from: vec3): void {
    const audio = this.taps[this.nextEmitter++ % this.taps.length]
    audio.getSceneObject().getTransform().setWorldPosition(from)
    audio.play(1)
    this.tapCount++
  }

  /** Old prints leave the live list at once, can't be pinched, and fade on their own. */
  private fadeOut(): void {
    this.steps = []
    if (!this.prints.length) return
    for (const p of this.prints) {
      for (let i = p.obj.getChildrenCount() - 1; i >= 0; i--) {
        const child = p.obj.getChild(i)
        if (child.name === "StepTarget") child.enabled = false
      }
    }
    this.fading.push({prints: this.prints, start: getTime()})
    this.prints = []
  }

  private updateFading(now: number): void {
    this.fading = this.fading.filter((f) => {
      const t = (now - f.start) / FADE
      if (t >= 1) {
        f.prints.forEach((p) => p.obj.destroy())
        return false
      }
      f.prints.forEach((p) => {
        p.material.mainPass.baseColor = this.tint(TEAL, 0.95 * (1 - t))
      })
      return true
    })
  }

  // ---------------------------------------------------------------- view

  private inView(point: vec3, margin: number, marginY: number = margin): boolean {
    const local = this.camera.getSceneObject().getTransform().getInvertedWorldTransform().multiplyPoint(point)
    if (local.z >= 0) return false
    const screen = this.camera.worldSpaceToScreenSpace(point)
    return screen.x > margin && screen.x < 1 - margin && screen.y > marginY && screen.y < 1 - marginY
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
    const edge = new vec3(Math.cos(angle) * 17, Math.sin(angle) * 17, -75)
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
    if (!this.session) return
    const now = getTime()

    this.watchPinches()
    this.scan()
    if (now >= this.nextRegroup) {
      this.nextRegroup = now + REGROUP_EVERY
      this.regroup()
      this.recheck()
    }
    if (this.commitPending && !this.slider.isDragging) {
      this.commitPending = false
      this.commitAge()
    }

    let offView = this.walk(now)
    let target = "walk"
    if (this.item.enabled) {
      this.faceItem()
      // An item out of view is always pointed at, unless the arrow is waiting on the walk.
      const at = this.item.getTransform().getWorldPosition()
      if (!offView && !this.inView(at, ITEM_MARGIN_X, ITEM_MARGIN_Y)) {
        offView = at
        target = "item"
      }
    }
    this.pointAt(offView, target)
    if (this.sliderHost.enabled) this.layoutPanel()

    this.updateGlows(now)
    this.updateFading(now)
    this.placeLine()
  }

  // ---------------------------------------------------------------- text

  private say(text: string): void {
    this.line.text = text
    this.line.getSceneObject().enabled = text.length > 0
    this.placeLine()
  }

  /** One line: above the age control once there is one, before that low in view. */
  private placeLine(): void {
    if (this.state === "looking" || this.state === "ready") {
      this.line.text = this.state === "looking" ? LINE_LOOK : LINE_PINCH
      this.line.getSceneObject().enabled = true
    }
    const line = this.line.getSceneObject().getTransform()
    if (this.sliderHost.enabled) {
      const panel = this.sliderHost.getTransform()
      line.setWorldPosition(panel.getWorldTransform().multiplyPoint(new vec3(0, LINE_Y, 0)))
      line.setWorldRotation(panel.getWorldRotation())
    } else {
      const head = this.camera.getSceneObject().getTransform()
      line.setWorldPosition(head.getWorldTransform().multiplyPoint(new vec3(0, -12, -PANEL_AHEAD)))
      line.setWorldRotation(head.getWorldRotation())
    }
  }

  private tint(color: vec4, alpha: number): vec4 {
    return new vec4(color.r, color.g, color.b, alpha)
  }
}
