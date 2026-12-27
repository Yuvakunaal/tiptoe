// Tiptoe: shows how a toddler could climb the room's own surfaces to something you put up high.
// Design: devpost/design-brief.md. Level surfaces are found with World Query; nothing is recognised.
// "Moving furniture" is a pinch: the stand-in dims the surface and leaves it out of the route.
import {IK} from "InteractionKit.lspkg/IK"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorInputType, InteractorTriggerType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {Age, Item, Route, Step, Top, CLIMB_FROM, climbMap, findRoute, nearest, planSteps, smoothOutline, walkEnd} from "./RouteLogic"
import {Climb, TEAL, PALE, arcPath, buildClimb, moveDots, pointFor, yawFor, tint} from "./Draw"
import {MapView, Node} from "./MapView"
import {CELL, Found, Grid, SAME_HEIGHT, floorOf, keepRecent} from "./Surfaces"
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
/** The age control and its line look the size they would at this distance, wherever the item is. */
const PANEL_AHEAD = 75
/** Room left between the item's ring and the panel (cm). */
const PANEL_GAP = 5
/** The panel may sit this far either side of straight ahead (per cm of depth), so the longest line fits. */
const PANEL_OFF_CENTRE = 0.012
/** Panel extent round the slider (cm): the line above it, the age labels below. */
const PANEL_TOP = 7.5
const PANEL_BOTTOM = -5
const PANEL_HALF_WIDTH = 27
const CONTROL_HALF_WIDTH = 9.5
/** The button stands to the right of the age control. */
const BUTTON_X = 18
const CONTROL_RIGHT = BUTTON_X + 7.5
/** On the map: how far ahead the age control sits, and how far below eye level (degrees). */
const MAP_AHEAD = 100
/** The control and heading are drawn smaller on the map, to fit in view above everything on it. */
const MAP_SCALE = 0.75
const MAP_BELOW = 12
/** Tried in turn when the control would cover a footprint or an arc there. */
const MAP_BELOW_ELSE = [12, 10, 8, 6, 4, 2, 0, -2, -4, -6, -8, -10, -12, 14, 16, 18, 20, 22, 24]
/** Every route on the map starts from one spot on the floor this far ahead of the user (cm). */
const START_AHEAD = 160
/** A surface the scan loses for less than this is still on the map (s). */
const KEEP_LOST = 3
/** It follows once the user has turned this far from it (degrees). */
const MAP_TURN = 15
const LINE_Y = 5.2
/** Stop positions along the slider, matching the knob's travel. */
const STOP_X = 6

export const LINE_LOOK = "Look around, including the floor"
export const LINE_PINCH = "Pinch a spot"
export const LINE_NOTHING = "Nothing to climb found in what you scanned"
export const LINE_CHECK = "Check an item"
export const LINE_BACK = "Back to map"
export const mapLine = (n: number) => `Can climb onto ${n} surface${n === 1 ? "" : "s"}`
/** No "nothing to climb" until the floor has been seen this long (s). */
const NOTHING_AFTER = 3
export const LINE_NEW_SPOT = "Pinch a new spot."
export const LINE_LOOKING = "Looking..."
export const LINE_NO_ROUTE = "No route found in what you scanned"
export const LINE_FROM_FLOOR = "Within reach from the floor."
export const LINE_MOVE = "Move this away"
export const LINE_MOVED = "Moved away"
export const climbLine = (steps: number) => `Reachable by climbing: ${steps} step${steps === 1 ? "" : "s"}.`

/** The dotted line from the last footprint up to the item: dot radius and spacing (cm). */
const REACH_DOT_RADIUS = 1
const REACH_DOT_GAP = 4.5
/** How strongly a dot shows where the line passes behind the age control. */
const REACH_BEHIND = 0.4
/** Trips a dot makes along its arc each second. */
const DOT_SPEED = 0.6

/** looking = still finding the floor, map = the climb map, ready = checking, waiting for a spot. */
export type Phase = "looking" | "map" | "ready" | "hidden" | "relocating"

export type SurfaceInfo = {id: number; h: number; moved: boolean; cells: {x: number; z: number}[]; foundAt: number}

type Print = {obj: SceneObject; material: Material; step: Step}
type Reach = {obj: SceneObject; material: Material; faint: Material}
type Fading = {prints: Print[]; climbs: Climb[]; reach: Reach | null; start: number}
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
  private recent = new Map<number, {surface: Found; seen: number}>()
  private mapTops: Found[] = []
  private map: MapView
  /** Where the user stood when the map was begun: climbs are drawn from that side. */
  private mapFrom: {x: number; z: number} | null = null
  private floorSeenAt = 0
  private mapPanelTarget: vec3 | null = null
  private checkButton: SceneObject
  private checkText: Text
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
  private climbs: Climb[] = []
  private reach: Reach | null = null

  private item: SceneObject
  private itemRing: SceneObject
  private itemCore: SceneObject
  /** Where the panel stands on the floor plane, which side of the item, and how much further. */
  private panelAt = vec3.zero()
  private panelSide = 1
  private panelExtra = 0
  private panelY = 0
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
  mapNodes(): Node[] {
    return this.map.list()
  }
  trunkPrints(): SceneObject[] {
    return this.map.trunkPrints()
  }
  /** The climb map as the rules give it now, with when each surface was first found. */
  get floorSteadySince(): number {
    return this.floorChangedAt
  }
  /**
   * How many footprints and arc points of the map (or the check) lie behind the age control, its
   * button or its line, as seen now.
   */
  panelCovers(): number {
    if (!this.sliderHost.enabled) return 0
    const t = this.sliderHost.getTransform()
    return this.covered(t.getWorldPosition(), t.getWorldScale().x)
  }
  get panelPosition(): vec3 {
    return this.sliderHost.getTransform().getWorldPosition()
  }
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
  get arcCount(): number {
    return this.climbs.length
  }
  get climbHandCount(): number {
    return this.climbs.reduce((n, c) => n + c.obj.children.filter((o) => o.name === "ClimbHand").length, 0)
  }
  /** Where each dot of the line from the last footprint to the item is. */
  reachPoints(): vec3[] {
    return this.reach ? this.reach.obj.children.map((d) => d.getTransform().getWorldPosition()) : []
  }
  /** How far each arc's line rises above the higher of its two footprints. */
  arcRises(): number[] {
    return this.climbs.map((c) => {
      const top = Math.max(c.path(0).y, c.path(1).y)
      let peak = top
      for (let i = 0; i <= 100; i++) peak = Math.max(peak, c.path(i / 100).y)
      return peak - top
    })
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
  /** What the map is built from: the surfaces seen now, and any lost in the last 3 s. */
  mapSurfaces(): SurfaceInfo[] {
    return this.surfaceList(this.mapTops)
  }
  surfaceList(found: Found[] = this.found): SurfaceInfo[] {
    return found.map((s) => ({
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
    this.buildCheckButton()
    this.map = new MapView(
      this.getSceneObject(),
      this.flat,
      (obj, step, at) => this.makeStep(obj, step, at),
      (at) => this.tap(at)
    )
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
    Shapes.addVisual(this.itemRing, Shapes.polyMesh(Shapes.ringPolys(8, ITEM_RADIUS)), solid(tint(TEAL, 1)), 50)
    this.itemCore = Shapes.child(this.item, "Core")
    const core = solid(new vec4(1, 0.95, 0.75, 1))
    Shapes.addVisual(this.itemCore, Shapes.polyMesh([Shapes.ellipse(0, 0, 4, 4, false)]), core, 51)

    this.hand = Shapes.child(this.item, "Handprint", new vec3(0, -0.8, 0.5))
    this.hand.getTransform().setLocalScale(vec3.one().uniformScale(1.5))
    Shapes.addVisual(this.hand, Shapes.polyMesh(Shapes.handPolys()), solid(tint(TEAL, 1)), 52)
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
    const backing = Shapes.flatMaterial(this.flat, tint(PALE, 0.16))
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
      const material = Shapes.flatMaterial(this.flat, tint(PALE, 0.7))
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

  private buildCheckButton(): void {
    this.checkButton = Shapes.child(this.sliderHost, "CheckButton", new vec3(BUTTON_X, 0.6, 0.5))
    const button = this.checkButton.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
    button.size = new vec3(15, 5, 1)
    button.initialize()
    addContentToElement(this.checkButton, {text: LINE_CHECK, textSize: 64})
    button.onTriggerUp.add(() => this.toggleCheck())
  }

  private setButtonText(text: string): void {
    const find = (obj: SceneObject): Text | null => {
      const own = obj.getComponent("Component.Text") as Text
      if (own) return own
      for (const c of obj.children) {
        const inner = find(c)
        if (inner) return inner
      }
      return null
    }
    this.checkText = this.checkText || find(this.checkButton)!
    this.checkText.text = text
  }

  private buildMoveButton(): void {
    this.moveHost = Shapes.child(this.getSceneObject(), "MoveButtonHost")
    const obj = Shapes.child(this.moveHost, "MoveButton")
    const button = obj.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
    button.size = new vec3(20, 6, 1)
    button.initialize()
    addContentToElement(obj, {text: LINE_MOVE, textSize: 115})
    button.onTriggerUp.add(() => this.moveAway())
    this.moveHost.enabled = false
  }

  private buildLine(): void {
    this.line = Shapes.label(this.getSceneObject(), "MessageLine", LINE_LOOK, LINE_SIZE, vec3.zero())
    // Over the hands and arcs, so it stays readable from any side.
    this.line.renderOrder = 50
  }

  private buildArrow(): void {
    const material = Shapes.flatMaterial(this.flat, tint(TEAL, 0.95))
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
    this.mapTops = keepRecent(this.found, this.recent, getTime(), KEEP_LOST)
    // A surface the user has just moved away, or brought back, is taken as it is now.
    for (const s of this.mapTops) {
      const now = this.found.find((f) => f.id === s.id)
      if (now) s.moved = now.moved
    }
    const floor = floorOf(this.found)
    // A lower large surface found later takes over as the floor.
    const floorMoved = floor !== null && this.floorY !== null && Math.abs(floor.y - this.floorY) > SAME_HEIGHT
    if (floor && (floorMoved || this.floorY === null)) this.floorChangedAt = getTime()
    if (floor) this.floorY = floor.y
    for (const s of this.found) {
      if (!s.isNew) continue
      this.foundAt.set(s.id, getTime())
    }
    this.drawOutlines()
    if (floorMoved) {
      this.map.clear(getTime())
      this.mapFrom = null
    }
    if (this.state === "looking" && this.floorY !== null && getTime() - this.floorChangedAt >= 1) this.openMap()
    // Every height is measured from the floor, so a new floor means starting the answer again.
    if (floorMoved && this.state === "hidden") this.ask(START_AFTER_CHANGE)
  }

  private tops(found: Found[] = this.found): Top[] {
    const floor = this.floorY
    if (floor === null) return []
    return found.map((s) => ({id: s.id, h: s.y - floor, cells: s.cells, moved: s.moved}))
  }

  // ---------------------------------------------------------------- climb map

  private openMap(): void {
    this.state = "map"
    this.floorSeenAt = getTime()
    this.sliderHost.enabled = true
    this.placeMapPanel(true)
  }

  private updateMap(): void {
    if (this.state !== "map" || this.floorY === null) return
    const now = getTime()
    // Every height is measured from the floor: wait until it holds still.
    if (now - this.floorChangedAt < 1) return
    const eye = this.eye()
    if (!this.mapFrom) {
      const ahead = this.ahead()
      this.mapFrom = {x: eye.x + ahead.x * START_AHEAD, z: eye.z + ahead.z * START_AHEAD}
    }
    const tops = this.tops(this.mapTops)
    const reached = climbMap(tops, this.age, this.mapFrom, this.map.reached())
    this.map.update(reached, tops, this.floorY, this.age, this.mapFrom, now, eye)
    if (this.map.size) this.say(mapLine(this.map.size))
    else this.say(now - this.floorSeenAt >= NOTHING_AFTER ? LINE_NOTHING : LINE_LOOK)
  }

  /** "Check an item" hides the map and waits for a spot; "Back to map" returns. */
  private toggleCheck(): void {
    this.moveHost.enabled = false
    if (this.state === "map") {
      this.map.clear(getTime())
      this.state = "ready"
      this.setButtonText(LINE_BACK)
      this.say(LINE_PINCH)
      return
    }
    if (this.state === "looking") return
    this.fadeOut()
    this.pending = false
    this.walking = false
    this.route = {kind: "none", ids: []}
    this.itemSpot = null
    this.item.enabled = false
    this.hand.enabled = false
    this.state = "map"
    this.mapFrom = null
    this.setButtonText(LINE_CHECK)
    this.placeMapPanel(false)
    this.updateMap()
  }

  /** Footprints and arcs on show, with a radius (cm), for keeping things off them. */
  private marks(): {at: vec3; radius: number}[] {
    const marks: {at: vec3; radius: number}[] = []
    const add = (prints: {obj: SceneObject}[], climbs: Climb[]) => {
      for (const p of prints) marks.push({at: p.obj.getTransform().getWorldPosition(), radius: 7})
      for (const c of climbs) for (let k = 0; k <= 12; k++) marks.push({at: c.path(k / 12), radius: 2})
    }
    add(this.prints, this.climbs)
    return marks.concat(this.map.marks(this.eye()))
  }

  /** How many marks the age control, its button or its line would cover, standing at a point. */
  private covered(at: vec3, scale: number): number {
    const eye = this.eye()
    const out = eye.sub(at).normalize()
    const right = vec3.up().cross(out).normalize()
    const up = out.cross(right)
    let count = 0
    for (const mark of this.marks()) {
      const ray = mark.at.sub(eye)
      const t = at.sub(eye).dot(out) / ray.dot(out)
      if (!(t > 0)) continue
      const hit = eye.add(ray.uniformScale(t)).sub(at)
      const r = mark.radius * t
      const x = hit.dot(right)
      const y = hit.dot(up)
      const control =
        x > -CONTROL_HALF_WIDTH * scale - r && x < CONTROL_RIGHT * scale + r && y > PANEL_BOTTOM * scale - r && y < (LINE_Y - 2) * scale + r
      const text = Math.abs(x) < PANEL_HALF_WIDTH * scale + r && y > (LINE_Y - 2) * scale - r && y < PANEL_TOP * scale + r
      if (control || text) count++
    }
    return count
  }

  private ahead(): vec3 {
    const back = this.camera.getSceneObject().getTransform().getWorldRotation().multiplyVec3(vec3.forward())
    return new vec3(-back.x, 0, -back.z).normalize()
  }

  /** The place in a direction, 12 degrees below the eye; a little higher or lower to clear the climbs. */
  private mapSpot(direction: vec3): vec3 {
    const eye = this.eye()
    let best = eye
    let fewest = Infinity
    for (const below of MAP_BELOW_ELSE) {
      const at = eye.add(direction.uniformScale(MAP_AHEAD)).add(new vec3(0, -MAP_AHEAD * Math.tan(below * MathUtils.DegToRad), 0))
      const count = this.covered(at, MAP_SCALE)
      if (count < fewest) {
        best = at
        fewest = count
      }
      if (count === 0) break
    }
    return best
  }

  private placeMapPanel(snap: boolean): void {
    this.mapPanelTarget = this.mapSpot(this.ahead())
    if (snap) this.sliderHost.getTransform().setWorldPosition(this.mapPanelTarget)
  }

  /** It stays put until the user turns away from it, then glides back. */
  private followMapPanel(): void {
    const eye = this.eye()
    const to = this.mapPanelTarget!.sub(eye)
    const flat = new vec3(to.x, 0, to.z)
    const distance = flat.length
    const turned = Math.acos(MathUtils.clamp(flat.normalize().dot(this.ahead()), -1, 1)) * MathUtils.RadToDeg
    // Walking up to it or away from it brings it back too.
    if (turned > MAP_TURN || distance < 0.6 * MAP_AHEAD || distance > 1.6 * MAP_AHEAD) this.placeMapPanel(false)
    const t = this.sliderHost.getTransform()
    const at = vec3.lerp(t.getWorldPosition(), this.mapPanelTarget!, Math.min(1, getDeltaTime() * 6))
    t.setWorldPosition(at)
    t.setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    t.setWorldScale(vec3.one().uniformScale(MAP_SCALE))
  }

  /** The age control or its button is aimed at or held. */
  private controlInUse(): boolean {
    if (!this.sliderHost.enabled) return false
    if (this.slider.isDragging) return true
    return [this.slider.getSceneObject(), this.checkButton].some((obj) => {
      const i = obj.getComponent(Interactable.getTypeName()) as Interactable
      return i.hoveringInteractor !== InteractorInputType.None || i.triggeringInteractor !== InteractorInputType.None
    })
  }

  /** New climbs may have appeared behind it: move it up or down, in the same direction. */
  private keepMapPanelClear(): void {
    if (this.state !== "map" && this.state !== "ready") return
    // Stay put while it covers nothing.
    if (this.covered(this.mapPanelTarget!, MAP_SCALE) === 0) return
    const to = this.mapPanelTarget!.sub(this.eye())
    this.mapPanelTarget = this.mapSpot(new vec3(to.x, 0, to.z).normalize())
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
      if (!outline.obj.enabled) outline.material.mainPass.baseColor = tint(PALE, 0.8)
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
    const material = Shapes.flatMaterial(this.flat, tint(PALE, 0.8))
    const visual = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mainMaterial = material
    visual.renderOrder = 3
    const label = Shapes.label(obj, "MovedLabel", LINE_MOVED, 120, vec3.zero())
    const target = Shapes.child(obj, "MovedTarget" + id)
    const interactable = this.makeTarget(target, this.box(vec3.one()))
    interactable.onTriggerEnd.add(() => this.restore(id))
    interactable.onHoverEnter.add(() => (material.mainPass.baseColor = tint(PALE, 1)))
    interactable.onHoverExit.add(() => (material.mainPass.baseColor = tint(PALE, 0.8)))
    return {obj, material, key: "", visual, label, target}
  }

  /** Fits the outline, label and pinch box to the surface as it is now. */
  private shapeOutline(outline: Outline, s: Found, key: string): void {
    outline.key = key
    outline.visual.mesh = Shapes.polyMesh(Shapes.outline(smoothOutline(s.cells), s.y + 0.8, 1.4).rim)

    // The label sits over a square that is really part of the surface.
    const mean = (f: (c: {x: number; z: number}) => number) => s.cells.reduce((n, c) => n + f(c), 0) / s.cells.length
    const top = {id: s.id, h: 0, cells: s.cells, moved: true}
    const middle = nearest(top, {x: mean((c) => c.x), z: mean((c) => c.z)}).cell
    const at = new vec3(middle.x, s.y + 12, middle.z)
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
    if (!id || (this.state !== "hidden" && this.state !== "map")) return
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
    this.updateMap()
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

  /**
   * The line and age control stand by the item, above or below it, and afterwards only move up or
   * down. Side to side they are set once, near enough to straight ahead for the line to fit.
   */
  private placeSlider(): void {
    const camera = this.camera.getSceneObject().getTransform()
    const eye = camera.getWorldPosition()
    const back = camera.getWorldRotation().multiplyVec3(vec3.forward())
    const ahead = new vec3(-back.x, 0, -back.z).normalize()
    const right = ahead.cross(vec3.up())
    const toItem = this.itemSpot!.sub(eye)
    const depth = Math.max(toItem.dot(ahead), PANEL_AHEAD)
    const off = toItem.dot(right)
    const limit = PANEL_OFF_CENTRE * depth
    this.panelAt = this.itemSpot!.add(right.uniformScale(MathUtils.clamp(off, -limit, limit) - off))
    this.sliderHost.enabled = true
    this.choosePanel(true)
    this.panelY = this.panelHeight(this.panelSide, this.panelExtra)
    this.layoutPanel()
  }

  private panelScale(): number {
    return Math.max(1, this.eye().distance(this.panelAt) / PANEL_AHEAD)
  }

  /** The height of the panel's middle that clears the item, on one side of it. */
  private panelHeight(side: number, extra: number): number {
    const scale = this.panelScale()
    const item = this.item.getTransform().getWorldPosition()
    const toEye = this.eye().sub(item)
    // Seen from above or below, a height apart looks smaller than it is.
    const level = Math.max(0.5, Math.hypot(toEye.x, toEye.z) / (toEye.length || 1))
    const reach = side > 0 ? -PANEL_BOTTOM : PANEL_TOP
    return item.y + (side * (ITEM_RADIUS + PANEL_GAP + (reach + extra) * scale)) / level
  }

  /**
   * Picks the side of the item and the distance that keep the panel on the display and off the
   * footprints, hands and arcs. Keeps the present choice unless another is clearly better.
   */
  private choosePanel(fresh: boolean = false): void {
    const eye = this.eye()
    const scale = this.panelScale()
    const floorY = this.floorY === null ? 0 : this.floorY
    const marks: {at: vec3; radius: number}[] = []
    this.steps.forEach((step, i) => {
      marks.push({at: pointFor(step, this.floorY!), radius: 8})
      const before = this.steps[i - 1]
      if (!before || !step.on || before.on === step.on) return
      const path = arcPath(pointFor(before, this.floorY!), pointFor(step, this.floorY!))
      for (let k = 1; k < 8; k++) marks.push({at: path(k / 8), radius: 4})
      marks.push({at: new vec3(step.x, floorY + step.h, step.z), radius: 14})
    })
    const last = this.steps[this.steps.length - 1]
    if (last) for (let k = 1; k < 12; k++) marks.push({at: vec3.lerp(pointFor(last, this.floorY!), this.itemSpot!, k / 12), radius: 3})
    const cost = (side: number, extra: number) => {
      const at = new vec3(this.panelAt.x, this.panelHeight(side, extra), this.panelAt.z)
      const out = eye.sub(at).normalize()
      const right = vec3.up().cross(out).normalize()
      const up = out.cross(right)
      let total = extra * 0.05 + (side < 0 ? 0.2 : 0)
      for (const edge of [PANEL_TOP, PANEL_BOTTOM]) {
        if (!this.inView(at.add(up.uniformScale(edge * scale)), 0.02)) total += 100
      }
      for (const mark of marks) {
        const ray = mark.at.sub(eye)
        const t = at.sub(eye).dot(out) / ray.dot(out)
        if (!(t > 0)) continue
        const hit = eye.add(ray.uniformScale(t)).sub(at)
        const r = mark.radius * t
        const x = hit.dot(right)
        const y = hit.dot(up)
        if (Math.abs(x) < PANEL_HALF_WIDTH * scale + r && y > PANEL_BOTTOM * scale - r && y < PANEL_TOP * scale + r) total += 1
      }
      return total
    }
    let best = {side: this.panelSide, extra: this.panelExtra, cost: fresh ? Infinity : cost(this.panelSide, this.panelExtra) - 0.5}
    for (const side of [1, -1]) {
      // Far enough down to clear the dotted line when there is no room above the item.
      for (let extra = 0; extra <= (side > 0 ? 16 : 44); extra += 2) {
        const c = cost(side, extra)
        if (c < best.cost) best = {side, extra, cost: c}
      }
    }
    this.panelSide = best.side
    this.panelExtra = best.extra
  }

  /** Every frame: ease up or down to the chosen height and face the viewer. Never moves sideways. */
  private layoutPanel(): void {
    const target = this.panelHeight(this.panelSide, this.panelExtra)
    this.panelY += (target - this.panelY) * Math.min(1, getDeltaTime() * 8)
    const at = new vec3(this.panelAt.x, this.panelY, this.panelAt.z)
    const t = this.sliderHost.getTransform()
    t.setWorldPosition(at)
    t.setWorldRotation(quat.lookAt(this.eye().sub(at).normalize(), vec3.up()))
    t.setWorldScale(vec3.one().uniformScale(this.panelScale()))
  }

  private commitAge(): void {
    const index = Math.round(MathUtils.clamp(this.slider.currentValue, 0, 1) * 2)
    if (Math.abs(this.slider.currentValue - index / 2) > 0.001) this.slider.resetToValue(index / 2)
    if (AGES[index] === this.age) return
    this.age = AGES[index]
    this.lightStop()
    if (this.state === "map") {
      this.map.clear(getTime())
      this.updateMap()
    }
    if (this.state === "hidden" && !this.pending) this.replan(START_AFTER_CHANGE)
  }

  /** The chosen age's mark and number are bright teal; the others are dim. */
  private lightStop(): void {
    this.stops.forEach((stop, i) => {
      const chosen = AGES[i] === this.age
      stop.material.mainPass.baseColor = chosen ? tint(TEAL, 1) : tint(PALE, 0.55)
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
    if (this.route.kind === "none") this.choosePanel()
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
    const low = tops.filter((s) => !s.moved && s.h >= CLIMB_FROM)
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
      if (s.h >= CLIMB_FROM) continue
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
      this.choosePanel()
    }
    if (this.nextStep >= this.steps.length) {
      this.walking = false
      this.hand.enabled = true
      this.addReach()
      this.say(this.route.kind === "floor" ? LINE_FROM_FLOOR : climbLine(this.route.ids.length))
      return null
    }
    const point = pointFor(this.steps[this.nextStep], this.floorY!)
    // The footprints wait until the user looks there.
    if (!this.inView(point, 0.02)) return point
    this.land(this.steps[this.nextStep++])
    this.nextAt = now + PRINT_INTERVAL
    return null
  }

  // ---------------------------------------------------------------- footprints

  private land(step: Step): void {
    const obj = Shapes.child(this.getSceneObject(), "Print" + this.prints.length)
    const material = Shapes.flatMaterial(this.flat, tint(TEAL, 0.95))
    Shapes.addVisual(Shapes.child(obj, "Foot"), Shapes.polyMesh(Shapes.footprintPolys(step.side)), material, 7)
    const position = pointFor(step, this.floorY!)
    obj.getTransform().setWorldPosition(position)
    obj.getTransform().setWorldRotation(yawFor(step.headingX, step.headingZ))
    const before = this.prints[this.prints.length - 1]
    this.prints.push({obj, material, step})
    this.tap(position)
    if (before && step.on && before.step.on !== step.on) this.addClimb(before.step, step)

    // Steps on furniture can be pinched; the surface holding the item can't be moved away.
    const holder = this.holder()
    if (step.on === 0 || (holder && holder.id === step.on)) return
    this.makeStep(obj, step, position)
  }

  /** A footprint on furniture can be pinched to offer "Move this away". */
  private makeStep(obj: SceneObject, step: Step, position: vec3): void {
    const interactable = this.makeTarget(Shapes.child(obj, "StepTarget"), this.box(new vec3(18, 10, 18)))
    interactable.onTriggerEnd.add(() => this.showMoveButton(step, position))
    interactable.onHoverEnter.add(() => obj.getTransform().setLocalScale(vec3.one().uniformScale(1.35)))
    interactable.onHoverExit.add(() => obj.getTransform().setLocalScale(vec3.one()))
  }

  // ---------------------------------------------------------------- climbs

  private addClimb(from: Step, to: Step): void {
    const surface = this.tops().find((t) => t.id === to.on)
    const climb = buildClimb(this.getSceneObject(), "Climb" + this.climbs.length, this.flat, from, to, surface, this.floorY!, this.eye())
    this.climbs.push(climb)
    this.updateClimbs(getTime())
  }

  /** A dotted line from where the child stands, at the last footprint, up to the item. */
  private addReach(): void {
    const last = this.steps[this.steps.length - 1]
    if (!last) return
    const from = pointFor(last, this.floorY!)
    const to = this.itemSpot!
    const obj = Shapes.child(this.getSceneObject(), "Reach")
    const material = Shapes.flatMaterial(this.flat, tint(TEAL, 1))
    material.mainPass.depthTest = false
    const faint = Shapes.flatMaterial(this.flat, tint(TEAL, REACH_BEHIND))
    faint.mainPass.depthTest = false
    const mesh = Shapes.polyMesh([Shapes.ellipse(0, 0, REACH_DOT_RADIUS, REACH_DOT_RADIUS, false)])
    const eye = this.eye()
    const count = Math.max(2, Math.ceil(from.distance(to) / REACH_DOT_GAP))
    for (let i = 0; i <= count; i++) {
      const at = vec3.lerp(from, to, i / count)
      const dot = Shapes.child(obj, "ReachDot")
      Shapes.addVisual(dot, mesh, material, 33)
      dot.getTransform().setWorldPosition(at)
      dot.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    }
    this.reach = {obj, material, faint}
    this.choosePanel()
  }

  /** The dotted line passes behind the age control: faint there, and broken at the line of text. */
  private clearReach(): void {
    if (!this.reach) return
    const panel = this.sliderHost.getTransform().getInvertedWorldTransform()
    const eye = panel.multiplyPoint(this.eye())
    for (const dot of this.reach.obj.children) {
      const at = panel.multiplyPoint(dot.getTransform().getWorldPosition())
      // Where the line of sight to the dot crosses the panel, in the panel's own units.
      const t = eye.z / (eye.z - at.z)
      const x = eye.x + (at.x - eye.x) * t
      const y = eye.y + (at.y - eye.y) * t
      const shown = this.sliderHost.enabled && t > 0
      const onControl = shown && x > -CONTROL_HALF_WIDTH - 1 && x < CONTROL_RIGHT + 1 && y > PANEL_BOTTOM - 0.5 && y < LINE_Y - 2
      const onText = shown && this.line.getSceneObject().enabled && Math.abs(x) < PANEL_HALF_WIDTH && y >= LINE_Y - 2 && y < PANEL_TOP
      dot.enabled = !onText
      const visual = dot.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      visual.mainMaterial = onControl ? this.reach.faint : this.reach.material
    }
  }

  private updateClimbs(now: number): void {
    const eye = this.eye()
    for (const climb of this.climbs) moveDots(climb, eye, now)
  }

  private showMoveButton(step: Step, above: vec3): void {
    if (this.state !== "hidden" && this.state !== "map") return
    this.moveTarget = step.on
    const at = this.moveButtonSpot(above)
    this.moveHost.getTransform().setWorldPosition(at)
    this.face(this.moveHost, at)
    this.moveHost.enabled = true
  }

  /**
   * A place by the pinched step where the button, as seen now, is on the display and covers as
   * little as possible of the line, age control, item and route. The nearest such place wins.
   */
  private moveButtonSpot(step: vec3): vec3 {
    const eye = this.eye()
    type Box = {x0: number; x1: number; y0: number; y1: number}
    const box = (points: vec3[]): Box => {
      const screen = points.map((p) => this.camera.worldSpaceToScreenSpace(p))
      const xs = screen.map((p) => p.x)
      const ys = screen.map((p) => p.y)
      return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)}
    }
    /** A rectangle facing the eye, centred on a point. */
    const facing = (at: vec3, halfWidth: number, halfHeight: number): Box => {
      const out = eye.sub(at).normalize()
      const right = vec3.up().cross(out).normalize()
      const up = out.cross(right)
      const corner = (x: number, y: number) => at.add(right.uniformScale(x * halfWidth)).add(up.uniformScale(y * halfHeight))
      return box([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)])
    }
    const taken: Box[] = []
    if (this.sliderHost.enabled) {
      const panel = this.sliderHost.getTransform().getWorldTransform()
      const rect = (x0: number, x1: number, y0: number, y1: number) =>
        box([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => panel.multiplyPoint(new vec3(x, y, 0))))
      taken.push(
        rect(-PANEL_HALF_WIDTH, PANEL_HALF_WIDTH, LINE_Y - 2, PANEL_TOP),
        rect(-CONTROL_HALF_WIDTH, CONTROL_RIGHT, PANEL_BOTTOM, LINE_Y - 2)
      )
    }
    if (this.item.enabled) taken.push(facing(this.item.getTransform().getWorldPosition(), ITEM_RADIUS, ITEM_RADIUS))
    const nodes = this.map.list()
    const prints: {obj: SceneObject}[] = nodes.reduce((all: {obj: SceneObject}[], n) => all.concat(n.prints), this.prints)
    for (const obj of prints.map((p) => p.obj).concat(this.map.trunkPrints())) {
      taken.push(facing(obj.getTransform().getWorldPosition(), 6, 6))
    }
    for (const n of nodes) {
      // The label, when it is this surface's.
      const label = n.label.getSceneObject()
      if (label.enabled) taken.push(facing(label.getTransform().getWorldPosition(), 30, 6))
    }
    for (const c of nodes.map((n) => n.climb).concat(this.climbs)) {
      for (let k = 0; k <= 10; k++) taken.push(facing(c.path(k / 10), 3, 3))
      for (const h of c.obj.children) {
        if (h.name === "ClimbHand") taken.push(facing(h.getTransform().getWorldPosition(), 9, 6))
      }
    }
    for (const p of this.reachPoints()) taken.push(facing(p, 2, 2))

    const out = eye.sub(step).normalize()
    const right = vec3.up().cross(out).normalize()
    let best = step.add(new vec3(0, 20, 0))
    let bestCost = Infinity
    for (let dy = -40; dy <= 60; dy += 2) {
      for (let dx = -80; dx <= 80; dx += 2) {
        const at = step.add(right.uniformScale(dx)).add(new vec3(0, dy, 0))
        const scale = Math.max(1, eye.distance(at) / 130)
        // The button is 20 x 6 cm before scaling; the rest is breathing room.
        const own = facing(at, 10.5 * scale, 3.5 * scale)
        if (!this.inView(at, ITEM_MARGIN_X, ITEM_MARGIN_Y)) continue
        if (own.x0 < ITEM_MARGIN_X || own.x1 > 1 - ITEM_MARGIN_X) continue
        let covered = 0
        for (const b of taken) {
          const w = Math.min(own.x1, b.x1) - Math.max(own.x0, b.x0)
          const h = Math.min(own.y1, b.y1) - Math.max(own.y0, b.y0)
          if (w > 0 && h > 0) covered += w * h
        }
        const cost = covered * 1e6 + Math.hypot(dx, dy)
        if (cost < bestCost) {
          bestCost = cost
          best = at
        }
      }
    }
    return best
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
    this.fading.push({prints: this.prints, climbs: this.climbs, reach: this.reach, start: getTime()})
    this.reach = null
    this.prints = []
    this.climbs = []
  }

  private updateFading(now: number): void {
    this.fading = this.fading.filter((f) => {
      const t = (now - f.start) / FADE
      if (t >= 1) {
        f.prints.forEach((p) => p.obj.destroy())
        f.climbs.forEach((c) => c.obj.destroy())
        if (f.reach) f.reach.obj.destroy()
        return false
      }
      if (f.reach) {
        f.reach.material.mainPass.baseColor = tint(TEAL, 1 - t)
        f.reach.faint.mainPass.baseColor = tint(TEAL, REACH_BEHIND * (1 - t))
      }
      f.prints.forEach((p) => {
        p.material.mainPass.baseColor = tint(TEAL, 0.95 * (1 - t))
      })
      for (const c of f.climbs) {
        for (const m of c.materials) {
          const color = m.mainPass.baseColor
          m.mainPass.baseColor = new vec4(color.r, color.g, color.b, Math.min(color.a, 1 - t))
        }
      }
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

  /**
   * Where the arrow goes instead when its place is on the age control or its line: beside the
   * control, on the side the target is. In camera space, 75 cm ahead.
   */
  private clearOfPanel(edge: vec3): vec2 | null {
    if (!this.sliderHost.enabled) return null
    const camera = this.camera.getSceneObject().getTransform().getInvertedWorldTransform()
    const panel = camera.multiplyPoint(this.sliderHost.getTransform().getWorldPosition())
    if (panel.z >= 0) return null
    const x = (panel.x * 75) / -panel.z
    const y = (panel.y * 75) / -panel.z
    const k = (this.sliderHost.getTransform().getWorldScale().x * 75) / -panel.z
    const on =
      Math.abs(edge.x - x) < PANEL_HALF_WIDTH * k + 2 && edge.y > y + (PANEL_BOTTOM - 2) * k && edge.y < y + (PANEL_TOP + 2) * k
    if (!on) return null
    return new vec2(edge.x < x ? x - CONTROL_HALF_WIDTH * k - 4 : x + CONTROL_RIGHT * k + 4, y - k)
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
    let angle = Math.atan2(local.y, local.x)
    const edge = new vec3(Math.cos(angle) * 17, Math.sin(angle) * 17, -75)
    const aside = local.z < 0 ? this.clearOfPanel(edge) : null
    if (aside) {
      edge.x = aside.x
      edge.y = aside.y
      angle = Math.atan2((local.y * 75) / -local.z - edge.y, (local.x * 75) / -local.z - edge.x)
    }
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
      this.updateMap()
      this.keepMapPanelClear()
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
    // The control never moves under the user's hand.
    if (!this.controlInUse()) {
      if (this.state === "map" || this.state === "ready") this.followMapPanel()
      else if (this.sliderHost.enabled) this.layoutPanel()
    }
    this.clearReach()

    const back = this.camera.getSceneObject().getTransform().getWorldRotation().multiplyVec3(vec3.forward())
    this.map.tick(now, this.eye(), back.uniformScale(-1))
    this.updateFading(now)
    this.updateClimbs(now)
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
      line.setWorldScale(panel.getWorldScale())
    } else {
      const head = this.camera.getSceneObject().getTransform()
      line.setWorldPosition(head.getWorldTransform().multiplyPoint(new vec3(0, -12, -PANEL_AHEAD)))
      line.setWorldRotation(head.getWorldRotation())
      line.setWorldScale(vec3.one())
    }
  }
}
