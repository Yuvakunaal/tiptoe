// Tiptoe: shows how a toddler could climb the room's own surfaces to something you put up high.
// Design: devpost/design-brief.md. Level surfaces are found with World Query; nothing is recognised.
// "Moving furniture" is a pinch: the stand-in dims the surface and leaves it out of the route.
import {IK} from "InteractionKit.lspkg/IK"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorInputType, InteractorTriggerType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {Bounds, Panel, makeButton, paint} from "./Panel"
import {Badges, RADIUS as BADGE_RADIUS, Step as Badge} from "./Badges"
import {RULES, Age, Item, Route, Step, Top, CLIMB_FROM, climbMap, findRoute, stepRises, nothingLine, nearest, planSteps, smoothOutline, walkEnd, outlines, reachLine, within, cleared} from "./RouteLogic"
import {Climb, TEAL, PALE, arcPath, buildClimb, moveDots, pointFor, yawFor, tint, growArc, ARC_DRAW} from "./Draw"
import {MapView, Node, LABEL_HALF_WIDTH, LABEL_HALF_HEIGHT} from "./MapView"
import {CELL, Found, Grid, SAME_HEIGHT, floorOf, keepRecent} from "./Surfaces"
import * as Shapes from "./Shapes"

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
/** The item's ring is 15 cm across at every distance and in every state; it is easier to pinch than it looks. */
const ITEM_RADIUS = 7.5
const ITEM_RING_WIDTH = 0.7
const ITEM_TARGET = 10
const LIFT = 8
/** The display is narrower than the camera image: closer to an edge than this is out of view. */
const ITEM_MARGIN_X = 0.09
const ITEM_MARGIN_Y = 0.04
/** The panel hangs in the top-left corner of the view, this deep and this far inside its edges (cm). */
const PANEL_AHEAD = 100
const PANEL_INSET = 0.5
/** The corner of the display, as fractions of the camera image from its left and top. */
const DISPLAY_LEFT = 0
const DISPLAY_TOP = 0
/** Every route on the map starts from one spot on the floor this far ahead of the user (cm). */
const START_AHEAD = 160
/** A surface the scan loses for less than this is still on the map (s). */
const KEEP_LOST = 3
export const LINE_LOOK = "Look around\nincluding the floor"
export const LINE_PINCH = "Pinch a spot\nwhere the item is"
export const LINE_MISSED = "No surface there\nLook at the spot\nand pinch again"
/** How long a pinch that found no surface is answered for (s). */
const MISSED_SECONDS = 2.5
export const LINE_CHECK = "Check an item"
export const LINE_BACK = "Back to map"
export const mapLine = (n: number) => `${n} surface${n === 1 ? "" : "s"}\nEstimated reachable by climbing`
/** No "no climb found" until the floor has been seen this long (s). */
const NOTHING_AFTER = 3
export const LINE_NEW_SPOT = "Pinch a new spot"
export const LINE_LOOKING = "Scan incomplete\nLook around"
export const LINE_NO_ROUTE = "No route found\nin scanned area\nNot a safety check"
export const LINE_FROM_FLOOR = "Within reach\nEstimated, from the floor"
export const LINE_MOVE = "Try without this"
export const LINE_MOVED = "Removed in Lens\nPinch to undo"
export const climbLine = (steps: number) => `${steps} step${steps === 1 ? "" : "s"}\nEstimated reachable by climbing`

/** The dotted line from the last footprint up to the item: dot radius and spacing (cm). */
const REACH_DOT_RADIUS = 1
const REACH_DOT_GAP = 4.5
/** The pinch box of a moved-away surface reaches this far above it, over the words, and below (cm). */
const TAG_TOP = 18
const TAG_UNDER = 4
/** Trips a dot makes along its arc each second. */
const DOT_SPEED = 0.6

/** looking = still finding the floor, map = the climb map, ready = checking, waiting for a spot. */
export type Phase = "looking" | "map" | "ready" | "hidden" | "relocating"

export type SurfaceInfo = {id: number; h: number; moved: boolean; cells: {x: number; z: number}[]; foundAt: number}

type Print = {obj: SceneObject; material: Material; step: Step}
type Reach = {obj: SceneObject; material: Material}
/** A thing the panel must not cover: a point, its radius (cm), and how much it matters. */
type Mark = {at: vec3; radius: number}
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
  private hand: SceneObject
  private arrow: SceneObject
  private arrowTarget = ""
  private panel: Panel
  private badges: Badges
  private chime: AudioComponent
  private chimes = 0
  private chimedMap = false
  private ringMaterial: Material
  private itemHovered = false
  private missedUntil = 0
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
  /** Footprints, arcs, labels, the route or the item behind the panel. */
  panelCovers(): number {
    return this.panel.root.enabled ? this.covered(this.allMarks()) : 0
  }
  get chimeCount(): number {
    return this.chimes
  }
  get panelMinimised(): boolean {
    return this.panel.minimised
  }
  get footnote(): string {
    return this.panel.footnote
  }
  get smallLine(): string {
    return this.panel.smallLine
  }
  get stepNumbers(): number[] {
    return this.badges.numbers()
  }
  /** Where a surface's badge stands. */
  badgeAt(id: number): vec3 | null {
    return this.badges.at("map" + id)
  }
  /** All four corners of a surface's label are on the display. */
  labelInView(node: Node): boolean {
    const t = node.label.getSceneObject().getTransform()
    const k = t.getWorldScale().x
    return this.onDisplay(this.facing(t.getWorldPosition(), LABEL_HALF_WIDTH * k, LABEL_HALF_HEIGHT * k))
  }
  get riseLine(): string {
    return this.badges.rise
  }
  /** The panel's top-left corner from the eye (cm): right, up and ahead. */
  panelCorner(): vec3 {
    const local = this.camera.getSceneObject().getTransform().getInvertedWorldTransform().multiplyPoint(this.panelPosition)
    return new vec3(local.x, local.y, -local.z)
  }
  /** Width and height of what is on show of the panel (cm). */
  panelSize(): vec2 {
    const b = this.panel.bounds
    return new vec2(b.right - b.left, b.top - b.bottom)
  }
  /** All four corners of what is on show of the panel are on the display. */
  panelInView(): boolean {
    const t = this.panel.root.getTransform().getWorldTransform()
    const b = this.panel.bounds
    return [b.left, b.right].every((x) => [b.bottom, b.top].every((y) => this.inView(t.multiplyPoint(new vec3(x, y, 0)), 0.005)))
  }
  panelTextOverflow(): number {
    return this.panel.textOverflow()
  }
  get panelPosition(): vec3 {
    return this.panel.root.getTransform().getWorldPosition()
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
    return this.panel.status
  }
  get arrowVisible(): boolean {
    return this.arrow.enabled
  }
  get sliderVisible(): boolean {
    return this.panel.controls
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
    // After the head has moved, so the panel never lags behind it.
    this.createEvent("LateUpdateEvent").bind(() => this.pinPanel())
  }

  private build(): void {
    this.buildItem()
    this.buildMoveButton()
    this.buildArrow()
    this.buildSound()
    this.panel = new Panel(
      this.getSceneObject(),
      this.flat,
      this.age,
      {
        onAge: (age) => this.pickAge(age),
        onAction: () => this.toggleCheck(),
      },
      LINE_CHECK
    )
    this.badges = new Badges(this.getSceneObject(), this.flat)
    this.map = new MapView(
      this.getSceneObject(),
      this.flat,
      (obj, step, at) => this.makeStep(obj, step, at),
      (at) => this.tap(at),
      (node) => this.labelSpot(node)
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
    this.ringMaterial = solid(tint(TEAL, 1))
    const ring = Shapes.ringPolys(ITEM_RADIUS - ITEM_RING_WIDTH, ITEM_RADIUS)
    Shapes.addVisual(this.itemRing, Shapes.polyMesh(ring), this.ringMaterial, 50)
    this.itemCore = Shapes.child(this.item, "Core")
    const core = solid(new vec4(1, 0.95, 0.75, 1))
    Shapes.addVisual(this.itemCore, Shapes.polyMesh([Shapes.ellipse(0, 0, 2.5, 2.5, false)]), core, 51)

    this.hand = Shapes.child(this.item, "Handprint", new vec3(0, -0.8, 0.5))
    this.hand.getTransform().setLocalScale(vec3.one().uniformScale(1.1))
    Shapes.addVisual(this.hand, Shapes.polyMesh(Shapes.handPolys()), solid(tint(TEAL, 1)), 52)
    this.hand.enabled = false

    const sphere = Shape.createSphereShape()
    sphere.radius = ITEM_TARGET
    const interactable = this.makeTarget(Shapes.child(this.item, "ItemTarget"), sphere)
    interactable.onTriggerEnd.add(() => this.onItemPinched())
    interactable.onHoverEnter.add(() => (this.itemHovered = true))
    interactable.onHoverExit.add(() => (this.itemHovered = false))
    this.item.enabled = false
  }

  private buildMoveButton(): void {
    this.moveHost = Shapes.child(this.getSceneObject(), "MoveButtonHost")
    const obj = Shapes.child(this.moveHost, "MoveButton")
    const button = makeButton(obj, new vec3(20, 6, 1), LINE_MOVE, 100)
    paint(button, true)
    button.onTriggerUp.add(() => this.moveAway())
    this.moveHost.enabled = false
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
    this.chime = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent
    this.chime.audioTrack = requireAsset("../Audio/SoftChime.wav") as AudioTrackAsset
    this.chime.playbackMode = Audio.PlaybackMode.LowLatency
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
    // A surface is on show until the regroup after the last that found it, so one interval is added.
    this.mapTops = keepRecent(this.found, this.recent, getTime(), KEEP_LOST + REGROUP_EVERY)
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
    this.panel.setRemoved(this.found.filter((s) => s.moved).length)
    if (floorMoved) {
      this.map.clear(getTime())
      this.mapFrom = null
    }
    if (this.state === "looking" && this.floorY !== null && getTime() - this.floorChangedAt >= 1) this.openMap()
    // Every height is measured from the floor, so a new floor means starting the answer again.
    if (floorMoved && this.state === "hidden") this.ask(START_AFTER_CHANGE)
    else this.keepPrintsClear()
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
    this.panel.setControls(true)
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
    if (this.map.size && !this.chimedMap) {
      this.chimedMap = true
      this.sound()
    }
    if (this.map.size) this.say(mapLine(this.map.size))
    else this.say(now - this.floorSeenAt >= NOTHING_AFTER ? nothingLine(this.age) : LINE_LOOK)
  }

  /** "Check an item" hides the map and waits for a spot; "Back to map" returns. */
  private toggleCheck(): void {
    this.moveHost.enabled = false
    if (this.state === "map") {
      this.map.clear(getTime())
      this.state = "ready"
      this.panel.setActionText(LINE_BACK)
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
    this.chimedMap = false
    this.panel.setActionText(LINE_CHECK)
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

  /** Everything the panel or gear can have in front of it, with a radius (cm). */
  private allMarks(): Mark[] {
    const marks: Mark[] = this.marks().concat(this.badges.marks())
    if (this.item.enabled) marks.push({at: this.item.getTransform().getWorldPosition(), radius: ITEM_RADIUS})
    this.outlines.forEach((o) => {
      if (!o.obj.enabled) return
      const at = o.label.getSceneObject().getTransform().getWorldPosition()
      marks.push({at, radius: 8})
    })
    if (this.moveHost.enabled) marks.push({at: this.moveHost.getTransform().getWorldPosition(), radius: 11})
    return marks
  }

  /** How many marks lie behind what is on show of the panel, seen from the eye. */
  private covered(marks: Mark[]): number {
    const camera = this.camera.getSceneObject().getTransform().getInvertedWorldTransform()
    const corner = this.panelCorner()
    const bounds = this.panel.bounds
    // A little air round it, so nothing touches its edges.
    const air = 0.5
    let count = 0
    for (const mark of marks) {
      const local = camera.multiplyPoint(mark.at)
      if (local.z >= 0) continue
      const k = PANEL_AHEAD / -local.z
      const x = local.x * k - corner.x
      const y = local.y * k - corner.y
      const r = mark.radius * k
      if (x < bounds.left - air - r || x > bounds.right + air + r) continue
      if (y < bounds.top + air + r && y > bounds.bottom - air - r) count++
    }
    return count
  }

  private ahead(): vec3 {
    const back = this.camera.getSceneObject().getTransform().getWorldRotation().multiplyVec3(vec3.forward())
    return new vec3(-back.x, 0, -back.z).normalize()
  }

  /** Every frame: the panel's top-left corner sits just inside the top-left of the view, facing it. */
  private pinPanel(): void {
    if (!this.panel) return
    const camera = this.camera.getSceneObject().getTransform()
    const through = this.camera.screenSpaceToWorldSpace(new vec2(DISPLAY_LEFT, DISPLAY_TOP), PANEL_AHEAD)
    const local = camera.getInvertedWorldTransform().multiplyPoint(through)
    // The corner of the display on the flat PANEL_AHEAD deep, then just in from it.
    const corner = local.uniformScale(PANEL_AHEAD / -local.z).add(new vec3(PANEL_INSET, -PANEL_INSET, 0))
    const t = this.panel.root.getTransform()
    t.setWorldPosition(camera.getWorldTransform().multiplyPoint(corner))
    t.setWorldRotation(camera.getWorldRotation())
  }

  // ---------------------------------------------------------------- moved-away surfaces

  /** Faint outline and a "Removed in Lens" tag over each dimmed surface; pinching it brings it back. */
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
    const label = Shapes.label(obj, "MovedLabel", LINE_MOVED, 90, vec3.zero())
    Shapes.plate(label)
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

    const {middle: centre, size} = this.tagBox(s)
    outline.target.getTransform().setWorldPosition(centre)
    const collider = outline.target.getComponent("Physics.ColliderComponent") as ColliderComponent
    collider.shape = this.box(size)
  }

  /** What can be pinched to bring a surface back: the surface itself and the words above it. */
  private tagBox(s: Found): {middle: vec3; size: vec3} {
    const xs = s.cells.map((c) => c.x)
    const zs = s.cells.map((c) => c.z)
    const size = new vec3(Math.max(...xs) - Math.min(...xs) + CELL, TAG_TOP + TAG_UNDER, Math.max(...zs) - Math.min(...zs) + CELL)
    const y = s.y + (TAG_TOP - TAG_UNDER) / 2
    return {middle: new vec3((Math.max(...xs) + Math.min(...xs)) / 2, y, (Math.max(...zs) + Math.min(...zs)) / 2), size}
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
      if (this.state !== "ready" && this.state !== "relocating") return
      if (hit) return this.hide(hit.position, hit.normal)
      // A pinch that does nothing looks broken: say why.
      this.missedUntil = getTime() + MISSED_SECONDS
      this.say(LINE_MISSED)
    })
  }

  private hide(spot: vec3, normal: vec3): void {
    this.missedUntil = 0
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
    this.panel.setControls(true)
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

  private pickAge(age: Age): void {
    if (age === this.age) return
    this.age = age
    this.panel.setAge(age)
    if (this.state === "map") {
      this.map.clear(getTime())
      this.chimedMap = false
      this.updateMap()
    }
    if (this.state === "hidden" && !this.pending) this.replan(START_AFTER_CHANGE)
  }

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
    if (this.route.kind === "none") this.sound()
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
    const outs = outlines(tops)
    for (const s of tops) {
      if (s.h >= CLIMB_FROM) continue
      for (const c of s.cells) {
        const covered = low.some((t) => t.h < 80 && t.cells.some((k) => k.x === c.x && k.z === c.z))
        if (covered || within(c, 0, outs) || !this.inView(new vec3(c.x, floorY + 1, c.z), 0.08)) continue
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
    }
    if (this.nextStep >= this.steps.length) {
      this.walking = false
      this.hand.enabled = true
      this.addReach()
      this.say(this.route.kind === "floor" ? LINE_FROM_FLOOR : climbLine(this.route.ids.length))
      this.sound()
      return null
    }
    const point = pointFor(this.steps[this.nextStep], this.floorY!)
    // The footprints wait until the user looks there.
    if (!this.inView(point, 0.02)) return point
    this.land(this.steps[this.nextStep++])
    this.nextAt = now + PRINT_INTERVAL
    return null
  }

  /**
   * The walk is planned once, and the scan goes on filling in: a print now inside furniture moves to
   * the line walked, or goes, drawn or not. One that a climb starts from stays.
   */
  private keepPrintsClear(): void {
    if (this.state !== "hidden" || !this.steps.length) return
    const outs = outlines(this.tops())
    const steps: Step[] = []
    const prints: typeof this.prints = []
    let changed = false
    this.steps.forEach((step, i) => {
      const next = this.steps[i + 1]
      const startsClimb = next !== undefined && next.on !== 0 && next.on !== step.on
      const kept = cleared(step, outs, 0) || (startsClimb ? step : null)
      const print = i < this.nextStep ? this.prints[i] : null
      if (kept !== step) changed = true
      if (!kept) {
        if (print) print.obj.destroy()
        return
      }
      steps.push(kept)
      if (!print) return
      if (kept !== step) {
        print.step = kept
        print.obj.getTransform().setWorldPosition(pointFor(kept, this.floorY!))
      }
      prints.push(print)
    })
    if (!changed) return
    this.steps = steps
    this.prints = prints
    this.nextStep = prints.length
    this.redrawFromPrints()
  }

  /** The climb arcs and the reach line start at prints, so they follow them; nothing animates again. */
  private redrawFromPrints(): void {
    const born = new Map<number, number>(this.climbs.map((c, i) => [i, c.born]))
    this.climbs.forEach((c) => c.obj.destroy())
    this.climbs = []
    this.prints.forEach((p, i) => {
      const before = this.prints[i - 1]
      if (!before || !p.step.on || before.step.on === p.step.on) return
      const n = this.climbs.length
      this.addClimb(before.step, p.step)
      if (born.has(n)) this.climbs[n].born = born.get(n)!
    })
    this.updateClimbs(getTime())
    if (!this.reach) return
    this.reach.obj.destroy()
    this.reach = null
    this.addReach()
  }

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

  private addClimb(from: Step, to: Step): void {
    const surface = this.tops().find((t) => t.id === to.on)
    const climb = buildClimb(this.getSceneObject(), "Climb" + this.climbs.length, this.flat, from, to, surface, this.floorY!, this.eye())
    climb.born = getTime()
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
    const mesh = Shapes.polyMesh([Shapes.ellipse(0, 0, REACH_DOT_RADIUS, REACH_DOT_RADIUS, false)])
    const eye = this.eye()
    // Straight to the item, unless that would pass through furniture: then up past it and across.
    const floorY = this.floorY!
    const line = reachLine({x: from.x, z: from.z, h: from.y - floorY}, this.itemAboveFloor(), this.tops()).map(
      (p) => new vec3(p.x, floorY + p.h, p.z)
    )
    const spots: vec3[] = [from]
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1]
      const b = k === line.length - 1 ? to : line[k]
      const count = Math.max(1, Math.ceil(a.distance(b) / REACH_DOT_GAP))
      for (let i = 1; i <= count; i++) spots.push(vec3.lerp(a, b, i / count))
    }
    for (const at of spots) {
      const dot = Shapes.child(obj, "ReachDot")
      Shapes.addVisual(dot, mesh, material, 33)
      dot.getTransform().setWorldPosition(at)
      dot.getTransform().setWorldRotation(quat.lookAt(eye.sub(at).normalize(), vec3.up()))
    }
    this.reach = {obj, material}
  }

  /** A badge for every climb whose arc has been drawn: its number, how far up, and the age's limit. */
  private badgeSteps(now: number): Badge[] {
    const climbs =
      this.state === "map"
        ? this.map.list().map((n) => ({climb: n.climb, number: n.level, key: "map" + n.id}))
        : this.climbs.map((climb, i) => ({climb, number: i + 1, key: "route" + i}))
    return climbs
      .filter((c) => c.climb.born >= 0 && now - c.climb.born >= ARC_DRAW)
      .map(({climb, number, key}) => {
        const rise = stepRises([climb.from.h, climb.to.h], this.age)[1]
        return {key, at: climb.path(1), number, up: rise.up, limit: rise.limit}
      })
  }

  /** A soft chime with each answer. */
  private sound(): void {
    this.chime.play(1)
    this.chimes++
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
    if (this.panel.root.enabled) {
      const panel = this.panel.root.getTransform().getWorldTransform()
      const {left, right: r, top, bottom} = this.panel.bounds
      taken.push(box([[left, bottom], [r, bottom], [r, top], [left, top]].map(([x, y]) => panel.multiplyPoint(new vec3(x, y, 0)))))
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
      if (label.enabled) taken.push(facing(label.getTransform().getWorldPosition(), 12, 3))
    }
    for (const c of nodes.map((n) => n.climb).concat(this.climbs)) {
      for (let k = 0; k <= 10; k++) taken.push(facing(c.path(k / 10), 3, 3))
      for (const h of c.obj.children) {
        if (h.name === "ClimbHand") taken.push(facing(h.getTransform().getWorldPosition(), 9, 6))
      }
    }
    for (const p of this.reachPoints()) taken.push(facing(p, 2, 2))
    // Where the removed tag will be once pressed: a second pinch in the same place must not undo the first.
    const moving = this.found.find((s) => s.id === this.moveTarget)
    let tag: Box | null = null
    if (moving) {
      const {middle, size} = this.tagBox(moving)
      const corners: vec3[] = []
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) corners.push(middle.add(new vec3(x * size.x, y * size.y, z * size.z)))
      tag = box(corners)
    }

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
        const onTag = tag && own.x0 < tag.x1 && own.x1 > tag.x0 && own.y0 < tag.y1 && own.y1 > tag.y0 ? 1 : 0
        const cost = onTag * 1e9 + covered * 1e6 + Math.hypot(dx, dy)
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
   * Where the arrow goes instead when its place is on the panel: beside it, on the side the target
   * is. In camera space, 75 cm ahead.
   */
  private clearOfPanel(edge: vec3): vec2 | null {
    if (!this.panel.root.enabled) return null
    const camera = this.camera.getSceneObject().getTransform().getInvertedWorldTransform()
    const panel = camera.multiplyPoint(this.panel.root.getTransform().getWorldPosition())
    if (panel.z >= 0) return null
    const k = 75 / -panel.z
    const x = panel.x * k
    const y = panel.y * k
    const {right, top, bottom} = this.panel.bounds
    const halfWidth = (right / 2) * k
    const middle = x + halfWidth
    if (Math.abs(edge.x - middle) >= halfWidth + 2 || edge.y >= y + top * k + 2 || edge.y <= y + bottom * k - 2) return null
    // It is in a corner: the arrow goes just inside it.
    return new vec2(x + right * k + 4, edge.y)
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
    if (this.state === "looking") this.say(LINE_LOOK)
    else if (this.state === "ready") this.say(now < this.missedUntil ? LINE_MISSED : LINE_PINCH)
    else if (this.state === "relocating") this.say(now < this.missedUntil ? LINE_MISSED : LINE_NEW_SPOT)
    this.panel.tick(getDeltaTime())
    this.pulse(now)
    const back = this.camera.getSceneObject().getTransform().getWorldRotation().multiplyVec3(vec3.forward())
    this.map.tick(now, this.eye(), back.uniformScale(-1))
    for (const climb of this.climbs) growArc(climb, now)
    this.badges.tick(
      this.badgeSteps(now),
      now,
      this.eye(),
      back.uniformScale(-1),
      (at, radius) => this.onDisplay(this.facing(at, radius, radius)),
      this.state !== "map"
    )
    this.updateFading(now)
    this.updateClimbs(now)
  }

  // ---------------------------------------------------------------- labels and badges

  /** The corners of a rectangle facing the eye, centred on a point. */
  private facing(at: vec3, halfWidth: number, halfHeight: number): vec3[] {
    const out = this.eye().sub(at).normalize()
    const right = vec3.up().cross(out).normalize()
    const up = out.cross(right)
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) =>
      at.add(right.uniformScale(x * halfWidth)).add(up.uniformScale(y * halfHeight))
    )
  }

  private onDisplay(corners: vec3[]): boolean {
    return corners.every((p) => this.inView(p, 0))
  }

  private screenBox(points: vec3[]): {x0: number; x1: number; y0: number; y1: number} {
    const screen = points.map((p) => this.camera.worldSpaceToScreenSpace(p))
    const xs = screen.map((p) => p.x)
    const ys = screen.map((p) => p.y)
    return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)}
  }

  /**
   * Beside a surface's badge: right of it, or else left, under or over it, wherever the label is whole
   * on the display and meets neither the panel nor another badge.
   */
  private labelSpot(node: Node): vec3 {
    const eye = this.eye()
    const badge = this.badges.at("map" + node.id) || node.climb.path(1).add(new vec3(0, 8, 0))
    const out = eye.sub(badge).normalize()
    const right = vec3.up().cross(out).normalize()
    const up = out.cross(right)
    const radius = BADGE_RADIUS * Math.max(1, eye.distance(badge) / 180)
    const scale = Math.max(1, eye.distance(badge) / 130)
    const halfWidth = LABEL_HALF_WIDTH * scale
    const halfHeight = LABEL_HALF_HEIGHT * scale
    const aside = radius + 1 + halfWidth
    const over = radius + 1 + halfHeight
    const spots = [
      badge.add(right.uniformScale(aside)),
      badge.sub(right.uniformScale(aside)),
      badge.sub(up.uniformScale(over)),
      badge.add(up.uniformScale(over)),
    ]
    const taken = this.badges.shown().filter((at) => at.distance(badge) > 1)
    const boxes = taken.map((at) => this.screenBox(this.facing(at, radius, radius)))
    if (this.panel.root.enabled) {
      const t = this.panel.root.getTransform().getWorldTransform()
      const b = this.panel.bounds
      boxes.push(this.screenBox([[b.left, b.bottom], [b.right, b.top]].map(([x, y]) => t.multiplyPoint(new vec3(x, y, 0)))))
    }
    const faults = (at: vec3) => {
      const corners = this.facing(at, halfWidth, halfHeight)
      const own = this.screenBox(corners)
      const met = boxes.filter((b) => own.x0 < b.x1 && own.x1 > b.x0 && own.y0 < b.y1 && own.y1 > b.y0).length
      return met + (this.onDisplay(corners) ? 0 : 10)
    }
    let best = spots[0]
    for (const spot of spots) if (faults(spot) < faults(best)) best = spot
    return best
  }

  // ---------------------------------------------------------------- text

  private say(text: string): void {
    const detail = this.numbersFor(text)
    if (this.panel.status !== text || this.panel.detailLine !== detail) this.panel.say(text, detail)
    this.panel.root.enabled = text.length > 0 || this.panel.controls
  }

  /** An answer about the item says what decided it: its height against the age's reach, or the floor. */
  private numbersFor(text: string): string {
    const answer = text === LINE_NO_ROUTE || text === LINE_FROM_FLOOR || (this.route.kind === "climb" && text === climbLine(this.route.ids.length))
    if (!answer || !this.itemSpot || this.floorY === null) return ""
    const h = this.itemAboveFloor().h
    const reach = RULES[this.age].reach
    // Low enough, yet not reached from the floor: there is nowhere to stand close enough to it.
    if (this.route.kind !== "floor" && h <= reach) return `Item ${Math.round(h)} cm up · outside floor reach`
    // Never "95 cm up, reach 95" for an item just out of reach.
    const shown = h > reach ? Math.max(Math.round(h), reach + 1) : Math.round(h)
    return `Item ${shown} cm up · est. reach ${reach} cm`
  }

  /** A gentle breath in the ring's light; it never changes size. Steady while aimed at. */
  private pulse(now: number): void {
    if (!this.item.enabled) return
    const level = this.itemHovered ? 1 : 0.82 + 0.18 * Math.sin(now * Math.PI)
    this.ringMaterial.mainPass.baseColor = tint(TEAL, level)
  }
}
