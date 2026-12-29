// The one panel: a status, a row of four age pills and a button, built from UI Kit components. It can be
// minimised to a gear with the short answer under it. Its origin is its top-left corner.
// Sizes are cm at 100 cm from the eye. Black is transparent on this display, so nothing is black.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {AGES, Age} from "./RouteLogic"
import * as Shapes from "./Shapes"

const PAD = 1
export const PILL_WIDTH = 4.1
export const PILL_HEIGHT = 3.6
const PILL_GAP = 0.3
const GAP = 1
export const PANEL_WIDTH = 4 * PILL_WIDTH + 3 * PILL_GAP + 2 * PAD
const MINUS = 2.6
const GEAR = 5
/** The header: a large first line and smaller ones under it. Heights of a line of each (cm). */
const TITLE_SIZE = 100
const LONG_TITLE_SIZE = 74
/** A first line longer than this is drawn at the smaller size, to fit. */
const LONG_TITLE = 11
const SUB_SIZE = 50
/** Under a long first line the others are a message of their own, and drawn as large as fits. */
const LONG_SUB_SIZE = 57
const TITLE_LINE = 2.4
const LONG_TITLE_LINE = 1.9
/** The numbers behind an answer, under it. */
const DETAIL_SIZE = 54
const DETAIL_LINE = 1.7
/** Over the row of ages, which show numbers only. */
const CAPTION_SIZE = 48
const CAPTION_LINE = 1.6
const SUB_LINE = 1.3
const LONG_SUB_LINE = 1.5
const MAX_SUB_LINES = 2
/** The header stands beside the minus button, from here to half a cm short of the right edge. */
const TEXT_LEFT = PAD + MINUS + 0.5
const TEXT_RIGHT = PANEL_WIDTH - 0.5
const SMALL_SIZE = 56
const RADIUS = 2.2
const SHRINK_SECONDS = 0.25

const LIGHT = new vec4(1, 1, 1, 1)
/** Text on the chosen age's pill, which is nearly white. */
const INK = new vec4(0, 0.16, 0.14, 1)
/** The one accent: a teal deep enough to carry light text. */
export const ACCENT = new vec4(0.03, 0.52, 0.48, 1)
const ACCENT_HOVER = new vec4(0.06, 0.64, 0.59, 1)
const ACCENT_PRESSED = new vec4(0.02, 0.4, 0.37, 1)
/** The chosen age: far the brightest thing on the panel, so it stands out from the other pills. */
const CHOSEN = new vec4(0.72, 1, 0.94, 1)
const CHOSEN_HOVER = new vec4(0.85, 1, 0.97, 1)
const CHOSEN_PRESSED = new vec4(0.55, 0.85, 0.79, 1)
// An additive display cannot block the room, only add light to it, and every bit added takes contrast
// from the light text in a bright room. So the backing is kept deep.
const BACKING = new vec4(0.11, 0.16, 0.21, 1)
const EDGE = new vec4(0.16, 0.42, 0.4, 1)
const MINT = new vec4(0.6, 0.96, 0.86, 1)
const RAISED = new vec4(0.27, 0.34, 0.42, 1)
const RAISED_HOVER = new vec4(0.4, 0.49, 0.59, 1)
const RAISED_PRESSED = new vec4(0.2, 0.26, 0.33, 1)

const contentOf = new Map<Button, ReturnType<typeof addContentToElement>>()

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
    contentOf.set(button, content)
  }
  paint(button, false)
  return button
}

export function paint(button: Button, selected: boolean, colors: vec4[] = [ACCENT, ACCENT_HOVER, ACCENT_PRESSED]): void {
  const visual = button.visual as RoundedRectangleVisual
  visual.defaultBaseType = "Color"
  visual.hoveredBaseType = "Color"
  visual.triggeredBaseType = "Color"
  visual.baseDefaultColor = selected ? colors[0] : RAISED
  visual.baseHoveredColor = selected ? colors[1] : RAISED_HOVER
  visual.baseTriggeredColor = selected ? colors[2] : RAISED_PRESSED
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
  const lines = text.split("\n")
  if (text.indexOf("Nothing to climb") === 0) return "Nothing to climb"
  // The map's count, without the header above it, has to say what it counts.
  const count = /^(\d+) surfaces?$/.exec(lines[0])
  if (count && lines[1] === "Reachable by climbing") return "Can climb onto " + count[1]
  if (text.indexOf("No route") === 0 || lines[1] === "Reachable by climbing") return lines[0]
  return lines.join(" ")
}

export class Panel {
  readonly root: SceneObject
  private full: SceneObject
  private mini: SceneObject
  private backing: RoundedRectangle
  private backingObject: SceneObject
  private blocker: SceneObject
  private blockerCollider: ColliderComponent
  private minus: SceneObject
  private gear: SceneObject
  private answer: Text
  private title: Text
  private sub: Text
  private numbers: Text
  private caption: Text
  private detail = ""
  private pills = new Map<Age, {obj: SceneObject; button: Button; content: ReturnType<typeof addContentToElement>}>()
  private action: SceneObject
  private hasControls = false
  private small = false
  /** 0 open, 1 minimised. */
  private shrunk = 0
  private shown = ""
  /** The answer under the gear: half its width, and the text that was measured. */
  private answerHalf = 0
  private measured = ""
  /** The text on show a frame ago: a new one can only be measured the frame after. */
  private seen = ""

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
    this.backing.border = true
    this.backing.borderSize = 0.18
    this.backing.borderColor = EDGE
    ;(back.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).renderOrder = 40
    this.buildBlocker()

    this.title = Shapes.label(this.full, "Status", "", TITLE_SIZE, vec3.zero())
    this.sub = Shapes.label(this.full, "StatusMore", "", SUB_SIZE, vec3.zero())
    this.numbers = Shapes.label(this.full, "StatusDetail", "", DETAIL_SIZE, vec3.zero())
    this.caption = Shapes.label(this.full, "AgeCaption", "Age in months", CAPTION_SIZE, vec3.zero())
    this.answer = Shapes.label(this.mini, "Answer", "", SMALL_SIZE, vec3.zero())
    for (const text of [this.title, this.sub, this.answer]) {
      text.textFill.color = LIGHT
      text.renderOrder = 50
    }
    this.numbers.textFill.color = MINT
    this.numbers.renderOrder = 50
    this.caption.textFill.color = LIGHT
    this.caption.renderOrder = 50

    AGES.forEach((a, i) => {
      const obj = Shapes.child(this.full, "Age" + a)
      const button = makeButton(obj, new vec3(PILL_WIDTH, PILL_HEIGHT, 1), String(a), 72)
      button.onTriggerUp.add(() => handlers.onAge(a))
      this.pills.set(a, {obj, button, content: contentOf.get(button)!})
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
    this.say(this.shown, this.detail)
  }

  get controls(): boolean {
    return this.hasControls
  }

  get minimised(): boolean {
    return this.small
  }

  /** A first, large line, and up to two small ones under it, split at line breaks. */
  say(text: string, detail: string = ""): void {
    this.shown = text
    this.detail = detail
    // Two lines, so that the letters can be large.
    this.numbers.text = detail.replace(" · ", "\n")
    this.numbers.getSceneObject().enabled = detail.length > 0
    const lines = text.split("\n")
    this.title.text = lines[0]
    this.title.size = lines[0].length > LONG_TITLE ? LONG_TITLE_SIZE : TITLE_SIZE
    this.sub.text = lines.slice(1).join("\n")
    this.sub.size = lines[0].length > LONG_TITLE ? LONG_SUB_SIZE : SUB_SIZE
    this.sub.getSceneObject().enabled = lines.length > 1
    this.answer.text = shortAnswer(text)
    this.layout()
  }

  get status(): string {
    return this.shown
  }

  get detailLine(): string {
    return this.detail
  }

  /** The line under the gear, while minimised. */
  get smallLine(): string {
    return this.small ? this.answer.text : ""
  }

  setAge(age: Age): void {
    this.pills.forEach((p, a) => {
      paint(p.button, a === age, [CHOSEN, CHOSEN_HOVER, CHOSEN_PRESSED])
      p.content.textColorOverride = a === age ? INK : LIGHT
    })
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
    this.measureAnswer()
    const goal = this.small ? 1 : 0
    if (this.shrunk === goal) return
    const step = dt / SHRINK_SECONDS
    this.shrunk = goal > this.shrunk ? Math.min(goal, this.shrunk + step) : Math.max(goal, this.shrunk - step)
    this.placeShrink()
  }

  /** What is on show now, from the top-left corner. */
  get bounds(): Bounds {
    if (this.small) {
      return {left: 0, right: Math.max(GEAR, 2 * this.answerHalf), top: 0, bottom: -GEAR - 2}
    }
    return {left: 0, right: PANEL_WIDTH, top: 0, bottom: -this.height}
  }

  /** How far the header reaches past the room for it (cm); 0 or less fits. */
  textOverflow(): number {
    if (!this.shown) return 0
    // The numbers run under the minus button, so they have the panel's whole width.
    const across = [this.title, this.sub, this.numbers]
      .filter((t) => t.getSceneObject().enabled && t.text)
      .map((t) => textHalfWidth(t) - (t === this.numbers ? PANEL_WIDTH - 1 : this.textWidth) / 2)
    return Math.max(...across, (this.subLines - MAX_SUB_LINES) * SUB_LINE)
  }

  private get textWidth(): number {
    return TEXT_RIGHT - (this.hasControls ? TEXT_LEFT : PAD)
  }

  private get subLines(): number {
    return Math.max(0, this.shown.split("\n").length - 1)
  }

  private get titleLine(): number {
    return !this.shown ? 0 : this.shown.split("\n")[0].length > LONG_TITLE ? LONG_TITLE_LINE : TITLE_LINE
  }

  private get subLine(): number {
    return this.shown.split("\n")[0].length > LONG_TITLE ? LONG_SUB_LINE : SUB_LINE
  }

  /** The row beside the minus button: as tall as the header needs, and never less than the button. */
  private get block(): number {
    return Math.max(MINUS, this.textHeight)
  }

  /** The header and, under it, the numbers. */
  private get header(): number {
    return this.block + this.detailHeight
  }

  private get detailHeight(): number {
    return this.detail ? this.detail.split(" · ").length * DETAIL_LINE + 0.2 : 0
  }

  private get textHeight(): number {
    return this.titleLine + this.subLines * this.subLine
  }

  private get height(): number {
    if (!this.hasControls) return this.header + 2 * PAD
    // Padding, header, the captioned row of ages and the button, a gap between each.
    return PAD + this.header + CAPTION_LINE + 2 * (GAP + PILL_HEIGHT) + PAD
  }

  private buildBlocker(): void {
    // A pinch on the panel's background is not a pinch on the room behind it.
    this.blocker = Shapes.child(this.full, "Blocker")
    this.blockerCollider = this.blocker.createComponent("Physics.ColliderComponent") as ColliderComponent
    // Left on, the collider takes a default 15 cm cube that stands out in front of the buttons and takes their clicks.
    this.blockerCollider.fitVisual = false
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
    const slab = Shape.createBoxShape()
    slab.size = new vec3(PANEL_WIDTH, height, 0.6)
    this.blockerCollider.shape = slab
    const place = (obj: SceneObject, x: number, y: number, z: number = 0.1) =>
      obj.getTransform().setLocalPosition(new vec3(x, y, z))
    this.minus.enabled = this.hasControls
    place(this.minus, PAD + MINUS / 2, -PAD - MINUS / 2)
    const textX = this.hasControls ? (TEXT_LEFT + TEXT_RIGHT) / 2 : PANEL_WIDTH / 2
    // The header's lines are centred together beside the button.
    const top = -PAD - (this.block - this.textHeight) / 2
    place(this.title.getSceneObject(), textX, top - this.titleLine / 2, 0.3)
    place(this.sub.getSceneObject(), textX, top - this.titleLine - (this.subLines * this.subLine) / 2, 0.3)
    place(this.numbers.getSceneObject(), PANEL_WIDTH / 2, -PAD - this.block - this.detailHeight / 2, 0.3)
    this.caption.getSceneObject().enabled = this.hasControls
    place(this.caption.getSceneObject(), PANEL_WIDTH / 2, -PAD - this.header - GAP / 2 - CAPTION_LINE / 2, 0.3)
    const rows = -PAD - this.header - GAP - CAPTION_LINE - PILL_HEIGHT / 2
    AGES.forEach((a, i) => {
      const obj = this.pills.get(a)!.obj
      obj.enabled = this.hasControls
      place(obj, PAD + PILL_WIDTH / 2 + i * (PILL_WIDTH + PILL_GAP), rows)
    })
    this.action.enabled = this.hasControls
    place(this.action, PANEL_WIDTH / 2, rows - PILL_HEIGHT - GAP)
    this.placeAnswer()
    this.placeShrink()
  }

  /** Only when the text has changed: measuring is rate limited. A hidden text cannot be measured. */
  private measureAnswer(): void {
    const text = this.answer.text
    if (!this.answer.getSceneObject().enabled || !this.mini.enabled || text === this.measured) return
    if (text !== this.seen) {
      this.seen = text
      return
    }
    const half = text ? textHalfWidth(this.answer) : 0
    if (text && half <= 0) return
    this.answerHalf = half
    this.measured = text
    this.placeAnswer()
  }

  /** Under the gear, its left edge level with the gear's. */
  private placeAnswer(): void {
    this.answer.getSceneObject().getTransform().setLocalPosition(new vec3(this.answerHalf, -GEAR - 1.2, 0.3))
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
