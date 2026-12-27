// The one panel: a status, four age pills and a button, built from UI Kit components. It can be
// minimised to a gear with the short answer under it. Its origin is its top-left corner.
// Sizes are cm at 100 cm from the eye. Black is transparent on this display, so nothing is black.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {AGES, Age} from "./RouteLogic"
import * as Shapes from "./Shapes"

const PAD = 2
export const PILL_WIDTH = 7
export const PILL_HEIGHT = 4
const GAP = 1
export const PANEL_WIDTH = 2 * PILL_WIDTH + GAP + 2 * PAD
const MINUS = 3
const GEAR = 5
/** Height of one line of status (cm), and the most lines there are. */
const LINE_HEIGHT = 1.6
const MAX_LINES = 3
/** The status stands beside the minus button, from here to 1 cm short of the right edge. */
const TEXT_LEFT = PAD + MINUS + 0.5
const TEXT_RIGHT = PANEL_WIDTH - 1
const TEXT_SIZE = 66
const SMALL_SIZE = 56
const RADIUS = 2.5
const SHRINK_SECONDS = 0.25

const LIGHT = new vec4(1, 1, 1, 1)
/** The one accent: a teal deep enough to carry light text. */
export const ACCENT = new vec4(0.03, 0.52, 0.48, 1)
const ACCENT_HOVER = new vec4(0.06, 0.64, 0.59, 1)
const ACCENT_PRESSED = new vec4(0.02, 0.4, 0.37, 1)
// An additive display cannot block the room: the backing is as bright as light text allows.
const BACKING = new vec4(0.27, 0.33, 0.4, 1)
const RAISED = new vec4(0.44, 0.51, 0.6, 1)
const RAISED_HOVER = new vec4(0.55, 0.63, 0.73, 1)
const RAISED_PRESSED = new vec4(0.33, 0.39, 0.47, 1)

/** A UI Kit button in the panel's colours, with a clear hover (lighter, outlined) and press (darker, smaller). */
export function makeButton(obj: SceneObject, size: vec3, text: string, textSize: number): Button {
  const button = obj.createComponent(Button.getTypeName()) as Button
  button.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
  button.size = size
  button.initialize()
  button.cornerRadius = size.y / 2
  button.renderOrder = 45
  if (text) {
    const content = addContentToElement(obj, {text, textSize})
    content.useTextColorOverride = true
    content.textColorOverride = LIGHT
  }
  paint(button, false)
  return button
}

export function paint(button: Button, selected: boolean): void {
  const visual = button.visual as RoundedRectangleVisual
  visual.defaultBaseType = "Color"
  visual.hoveredBaseType = "Color"
  visual.triggeredBaseType = "Color"
  visual.baseDefaultColor = selected ? ACCENT : RAISED
  visual.baseHoveredColor = selected ? ACCENT_HOVER : RAISED_HOVER
  visual.baseTriggeredColor = selected ? ACCENT_PRESSED : RAISED_PRESSED
  visual.defaultHasBorder = false
  visual.hoveredHasBorder = true
  visual.hoveredBorderType = "Color"
  visual.borderHoveredColor = LIGHT
  visual.hoveredBorderSize = 0.25
  visual.triggeredHasBorder = true
  visual.triggeredBorderType = "Color"
  visual.borderTriggeredColor = LIGHT
  visual.triggeredScale = new vec3(0.95, 0.95, 1)
}

export function textOf(obj: SceneObject): Text | null {
  const own = obj.getComponent("Component.Text") as Text
  if (own) return own
  for (const c of obj.children) {
    const inner = textOf(c)
    if (inner) return inner
  }
  return null
}

/** A rectangle in the panel's own cm. */
export type Bounds = {left: number; right: number; top: number; bottom: number}

export type PanelHandlers = {
  onAge: (age: Age) => void
  onAction: () => void
}

/** The answer in as few words as it takes, for under the gear. */
export function shortAnswer(text: string): string {
  const words = text.split("\n")
  if (text.indexOf("Nothing to climb") === 0) return "Nothing to climb"
  if (text.indexOf("No route") === 0) return words[0]
  return words.join(" ")
}

export class Panel {
  readonly root: SceneObject
  private full: SceneObject
  private mini: SceneObject
  private backing: RoundedRectangle
  private backingObject: SceneObject
  private blocker: SceneObject
  private blockerShape: BoxShape
  private minus: SceneObject
  private gear: SceneObject
  private answer: Text
  private statusText: Text
  private pills = new Map<Age, {obj: SceneObject; button: Button}>()
  private action: SceneObject
  private hasControls = false
  private small = false
  /** 0 open, 1 minimised. */
  private shrunk = 0
  private shown = ""

  constructor(parent: SceneObject, private flat: Material, age: Age, handlers: PanelHandlers, actionText: string) {
    this.root = Shapes.child(parent, "Panel")
    this.full = Shapes.child(this.root, "Full")
    this.mini = Shapes.child(this.root, "Mini")

    const back = (this.backingObject = Shapes.child(this.full, "Backing"))
    this.backing = back.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.backing.size = new vec2(PANEL_WIDTH, 1)
    this.backing.cornerRadius = RADIUS
    this.backing.backgroundColor = BACKING
    this.backing.initialize()
    ;(back.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).renderOrder = 40
    this.buildBlocker()

    this.statusText = Shapes.label(this.full, "Status", "", TEXT_SIZE, vec3.zero())
    this.answer = Shapes.label(this.mini, "Answer", "", SMALL_SIZE, vec3.zero())
    for (const text of [this.statusText, this.answer]) {
      text.textFill.color = LIGHT
      text.renderOrder = 50
    }

    AGES.forEach((a, i) => {
      const obj = Shapes.child(this.full, "Age" + a)
      const button = makeButton(obj, new vec3(PILL_WIDTH, PILL_HEIGHT, 1), a + " mo", 72)
      button.onTriggerUp.add(() => handlers.onAge(a))
      this.pills.set(a, {obj, button})
    })

    this.action = Shapes.child(this.full, "CheckButton")
    makeButton(this.action, new vec3(PANEL_WIDTH - 2 * PAD, PILL_HEIGHT, 1), actionText, 72).onTriggerUp.add(() =>
      handlers.onAction()
    )

    this.minus = Shapes.child(this.full, "Minimise")
    makeButton(this.minus, new vec3(MINUS, MINUS, 1), "", 0).onTriggerUp.add(() => (this.small = true))
    this.addIcon(Shapes.child(this.minus, "Icon", new vec3(0, 0, 0.8)), [rectPoly(1.7, 0.4)], 1)

    this.gear = Shapes.child(this.mini, "Gear", new vec3(GEAR / 2, -GEAR / 2, 0.1))
    makeButton(this.gear, new vec3(GEAR, GEAR, 1), "", 0).onTriggerUp.add(() => this.restore())
    this.addIcon(Shapes.child(this.gear, "Icon", new vec3(0, 0, 0.8)), gearPolys(1.7), 1)
    this.mini.enabled = false

    this.setAge(age)
    this.say("")
  }

  /** The status only, before there is anything to choose; then the whole panel. */
  setControls(on: boolean): void {
    if (on === this.hasControls) return
    this.hasControls = on
    this.say(this.shown)
  }

  get controls(): boolean {
    return this.hasControls
  }

  get minimised(): boolean {
    return this.small
  }

  /** Up to three lines, split at line breaks. */
  say(text: string): void {
    this.shown = text
    this.statusText.text = text
    this.answer.text = shortAnswer(text)
    this.layout()
  }

  get status(): string {
    return this.shown
  }

  /** The line under the gear, while minimised. */
  get smallLine(): string {
    return this.small ? this.answer.text : ""
  }

  setAge(age: Age): void {
    this.pills.forEach((p, a) => paint(p.button, a === age))
  }

  setActionText(text: string): void {
    textOf(this.action)!.text = text
  }

  restore(): void {
    this.small = false
    this.full.enabled = true
  }

  /** Shrinks into the gear, or grows back out of it. */
  tick(dt: number): void {
    // The text's width is known a frame after it changes.
    if (this.small) this.placeAnswer()
    const goal = this.small ? 1 : 0
    if (this.shrunk === goal) return
    const step = dt / SHRINK_SECONDS
    this.shrunk = goal > this.shrunk ? Math.min(goal, this.shrunk + step) : Math.max(goal, this.shrunk - step)
    this.placeShrink()
  }

  /** What is on show now, from the top-left corner. */
  get bounds(): Bounds {
    if (this.small) {
      const width = this.answer.text ? 2 * textHalfWidth(this.answer) : 0
      return {left: 0, right: Math.max(GEAR, width), top: 0, bottom: -GEAR - 2}
    }
    return {left: 0, right: PANEL_WIDTH, top: 0, bottom: -this.height}
  }

  /** How far the status reaches past the room for it (cm); 0 or less fits. */
  textOverflow(): number {
    if (!this.shown) return 0
    const lines = this.shown.split("\n").length
    const across = textHalfWidth(this.statusText) - this.textWidth / 2
    return Math.max(across, (lines - MAX_LINES) * LINE_HEIGHT)
  }

  private get textWidth(): number {
    return TEXT_RIGHT - (this.hasControls ? TEXT_LEFT : 1)
  }

  /** The row beside the minus button: as tall as the status needs, and never less than the button. */
  private get block(): number {
    const lines = this.shown ? this.shown.split("\n").length : 0
    return Math.max(MINUS, lines * LINE_HEIGHT)
  }

  private get height(): number {
    if (!this.hasControls) return this.block + 2 * PAD
    // Padding, status, two rows of pills and the button, a gap between each.
    return PAD + this.block + 3 * (GAP + PILL_HEIGHT) + PAD
  }

  private buildBlocker(): void {
    // A pinch on the panel's background is not a pinch on the room behind it.
    this.blocker = Shapes.child(this.full, "Blocker")
    const collider = this.blocker.createComponent("Physics.ColliderComponent") as ColliderComponent
    this.blockerShape = Shape.createBoxShape()
    collider.shape = this.blockerShape
    this.blocker.createComponent(Interactable.getTypeName())
  }

  private addIcon(parent: SceneObject, polys: Shapes.Poly[], alpha: number): void {
    const material = Shapes.flatMaterial(this.flat, new vec4(1, 1, 1, alpha))
    material.mainPass.depthTest = false
    Shapes.addVisual(parent, Shapes.polyMesh(polys), material, 52)
  }

  private layout(): void {
    const height = this.height
    const middle = new vec3(PANEL_WIDTH / 2, -height / 2, 0)
    this.backing.size = new vec2(PANEL_WIDTH, height)
    this.backingObject.getTransform().setLocalPosition(middle.add(new vec3(0, 0, -0.6)))
    // Behind the buttons.
    this.blocker.getTransform().setLocalPosition(middle.add(new vec3(0, 0, -1.2)))
    this.blockerShape.size = new vec3(PANEL_WIDTH, height, 0.6)
    const place = (obj: SceneObject, x: number, y: number, z: number = 0.1) =>
      obj.getTransform().setLocalPosition(new vec3(x, y, z))
    this.minus.enabled = this.hasControls
    place(this.minus, PAD + MINUS / 2, -PAD - MINUS / 2)
    const textX = this.hasControls ? (TEXT_LEFT + TEXT_RIGHT) / 2 : PANEL_WIDTH / 2
    place(this.statusText.getSceneObject(), textX, -PAD - this.block / 2, 0.3)
    const rows = -PAD - this.block - GAP - PILL_HEIGHT / 2
    AGES.forEach((a, i) => {
      const obj = this.pills.get(a)!.obj
      obj.enabled = this.hasControls
      const column = i % 2
      place(obj, PAD + PILL_WIDTH / 2 + column * (PILL_WIDTH + GAP), rows - Math.floor(i / 2) * (PILL_HEIGHT + GAP))
    })
    this.action.enabled = this.hasControls
    place(this.action, PANEL_WIDTH / 2, rows - 2 * (PILL_HEIGHT + GAP))
    this.placeAnswer()
    this.placeShrink()
  }

  /** Under the gear, its left edge level with the gear's. */
  private placeAnswer(): void {
    const half = this.answer.text ? textHalfWidth(this.answer) : 0
    this.answer.getSceneObject().getTransform().setLocalPosition(new vec3(half, -GEAR - 1.2, 0.3))
  }

  private placeShrink(): void {
    const k = this.shrunk * this.shrunk * (3 - 2 * this.shrunk)
    // Scaling about the origin draws it into its top-left corner.
    this.full.getTransform().setLocalScale(vec3.one().uniformScale(Math.max(0.001, 1 - k)))
    this.full.enabled = this.shrunk < 1
    this.mini.enabled = this.shrunk > 0
    this.gear.getTransform().setLocalScale(vec3.one().uniformScale(Math.max(0.001, k)))
    this.answer.getSceneObject().enabled = this.shrunk === 1
  }
}

function textHalfWidth(text: Text): number {
  const box = text.getBoundingBox()
  return Math.max(-box.left, box.right)
}

function rectPoly(w: number, h: number): Shapes.Poly {
  const at = (x: number, y: number) => new vec3(x, y, 0)
  return {points: [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)]}
}

/** A cog: a ring with eight square teeth. */
function gearPolys(r: number): Shapes.Poly[] {
  const polys = Shapes.ringPolys(r * 0.32, r * 0.72)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const at = (radius: number, turn: number) => new vec3(Math.cos(a + turn) * radius, Math.sin(a + turn) * radius, 0)
    polys.push({points: [at(r * 0.66, -0.24), at(r, -0.16), at(r, 0.16), at(r * 0.66, 0.24)]})
  }
  return polys
}
