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
const GAP = 0.9
export const PANEL_WIDTH = 4 * PILL_WIDTH + 3 * PILL_GAP + 2 * PAD
const MINUS = 2.3
const GEAR = 5
/** The header: a large first line and smaller ones under it. Heights of a line of each (cm). */
const TITLE_SIZE = 100
const LONG_TITLE_SIZE = 72
/** A first line longer than this is drawn at the smaller size, to fit. */
const LONG_TITLE = 11
const SUB_SIZE = 52
/** Under a long first line the others are a message of their own, and drawn as large as fits. */
const LONG_SUB_SIZE = 52
const TITLE_LINE = 2.4
const LONG_TITLE_LINE = 1.9
/** The numbers behind an answer: a card for each, its name over its value. */
const CARD_HEIGHT = 3.9
const CARD_GAP = 0.3
const CARD_NAME_SIZE = 44
const CARD_VALUE_SIZE = 78
/** Over the row of ages, which show numbers only. */
const CAPTION_SIZE = 46
const CAPTION_LINE = 1.6
const SUB_LINE = 1.3
const LONG_SUB_LINE = 1.5
const MAX_SUB_LINES = 2
/** The first line is centred on the panel, clear of the minus button on both sides. */
const BESIDE = PAD + MINUS + 0.2
/** Smaller lines this short in all are set as one. */
const ONE_LINE = 30
const SMALL_SIZE = 56
/** The line at the foot of the panel: what the answers are not. */
const FOOT_SIZE = 44
const FOOT_LINE = 1.5
export const FOOTNOTE = "Estimate only, not a safety check"
export const removedNote = (n: number) => `Simulation: ${n} surface${n === 1 ? "" : "s"} removed`
const RADIUS = 2.2
const SHRINK_SECONDS = 0.25

const LIGHT = new vec4(1, 1, 1, 1)
/** Text on the chosen age's pill, which is nearly white. */
const INK = new vec4(0, 0.16, 0.14, 1)
// An additive display cannot block the room, only add light to it, and every bit added under light text
// takes contrast from it in a bright room. So fills are kept dim, and bright borders give the shapes.
/** The one accent: a deep teal, edged in a bright one. */
export const ACCENT = new vec4(0.01, 0.24, 0.22, 1)
const ACCENT_HOVER = new vec4(0.03, 0.4, 0.37, 1)
const ACCENT_PRESSED = new vec4(0.01, 0.17, 0.16, 1)
/** The chosen age: far the brightest thing on the panel, so it stands out from the other pills. */
const CHOSEN = new vec4(0.72, 1, 0.94, 1)
const CHOSEN_HOVER = new vec4(0.85, 1, 0.97, 1)
const CHOSEN_PRESSED = new vec4(0.55, 0.85, 0.79, 1)
const BACKING = new vec4(0.03, 0.05, 0.07, 1)
const EDGE = new vec4(0.28, 0.72, 0.66, 1)
const MINT = new vec4(0.6, 0.96, 0.86, 1)
/** The height of an item that is out of reach from the floor. */
const AMBER = new vec4(1, 0.83, 0.42, 1)
const MUTED = new vec4(0.88, 0.94, 0.97, 1)
const CARD = new vec4(0.08, 0.12, 0.16, 1)
const RAISED = new vec4(0.07, 0.1, 0.13, 1)
const RAISED_HOVER = new vec4(0.2, 0.27, 0.34, 1)
const RAISED_PRESSED = new vec4(0.05, 0.07, 0.09, 1)
/** Round a control that is not the chosen one, so it reads as a button without a bright fill. */
const RIM = new vec4(0.5, 0.62, 0.7, 1)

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
  visual.defaultHasBorder = true
  visual.defaultBorderType = "Color"
  visual.borderDefaultColor = selected ? EDGE : RIM
  visual.defaultBorderSize = 0.2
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
  if (text.indexOf("No climb found") === 0) return "No climb found"
  // The map's count, without the header above it, has to say what it counts.
  const count = /^(\d+) surfaces?$/.exec(lines[0])
  if (count && lines[1] === "Estimated reachable by climbing") return "Est. climbable: " + count[1]
  if (text.indexOf("No route") === 0 || lines[1] === "Estimated reachable by climbing") return lines[0]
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
  private cards: {obj: SceneObject; back: RoundedRectangle; name: Text; value: Text}[] = []
  private caption: Text
  private detail = ""
  private foot: Text
  private removed = 0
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
    for (let i = 0; i < 2; i++) this.cards.push(this.buildCard(i))
    this.caption = Shapes.label(this.full, "AgeCaption", "Age in months (illustrative)", CAPTION_SIZE, vec3.zero())
    this.answer = Shapes.label(this.mini, "Answer", "", SMALL_SIZE, vec3.zero())
    for (const text of [this.title, this.sub, this.answer]) {
      text.textFill.color = LIGHT
      text.renderOrder = 50
    }
    this.sub.textFill.color = MUTED
    this.caption.textFill.color = MUTED
    this.caption.renderOrder = 50
    this.foot = Shapes.label(this.full, "Footnote", FOOTNOTE, FOOT_SIZE, vec3.zero())
    this.foot.textFill.color = MUTED
    this.foot.renderOrder = 50

    AGES.forEach((a, i) => {
      const obj = Shapes.child(this.full, "Age" + a)
      const button = makeButton(obj, new vec3(PILL_WIDTH, PILL_HEIGHT, 1), String(a), 72)
      button.onTriggerUp.add(() => handlers.onAge(a))
      this.pills.set(a, {obj, button, content: contentOf.get(button)!})
    })

    this.action = Shapes.child(this.full, "CheckButton")
    const action = makeButton(this.action, new vec3(PANEL_WIDTH - 2 * PAD, PILL_HEIGHT, 1), actionText, 72)
    action.onTriggerUp.add(() => handlers.onAction())
    // Solid teal: the one thing here that does something other than choose.
    paint(action, true)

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
    this.fillCards(detail)
    const lines = text.split("\n")
    this.title.text = lines[0]
    this.title.size = lines[0].length > LONG_TITLE ? LONG_TITLE_SIZE : TITLE_SIZE
    this.sub.text = smallLines(text).join("\n")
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

  get footnote(): string {
    return this.foot.text
  }

  /** While surfaces are removed in the Lens, the footnote says so: nothing real has moved. */
  setRemoved(count: number): void {
    if (count === this.removed) return
    this.removed = count
    this.foot.text = count ? removedNote(count) : FOOTNOTE
    this.foot.textFill.color = count ? AMBER : MUTED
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
    const rooms: [Text, number][] = [
      [this.title, this.textWidth],
      [this.sub, PANEL_WIDTH - 1],
      [this.foot, PANEL_WIDTH - 1],
    ]
    for (const c of this.cards) rooms.push([c.name, c.back.size.x], [c.value, c.back.size.x])
    const across = rooms
      .filter(([t]) => t.getSceneObject().isEnabledInHierarchy && t.text)
      .map(([t, room]) => textHalfWidth(t) - room / 2)
    return Math.max(...across, (this.subLines - MAX_SUB_LINES) * SUB_LINE)
  }

  private get textWidth(): number {
    return PANEL_WIDTH - 2 * (this.hasControls ? BESIDE : PAD)
  }

  private get subLines(): number {
    return smallLines(this.shown).length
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
    return this.detail ? CARD_HEIGHT + GAP / 2 : 0
  }

  private get textHeight(): number {
    return this.titleLine + this.subLines * this.subLine
  }

  private get height(): number {
    if (!this.hasControls) return this.header + 2 * PAD
    // Padding, header, the captioned row of ages and the button, a gap between each, then the footnote.
    return PAD + this.header + CAPTION_LINE + 2 * (GAP + PILL_HEIGHT) + FOOT_LINE + PAD
  }

  private buildCard(i: number): {obj: SceneObject; back: RoundedRectangle; name: Text; value: Text} {
    const obj = Shapes.child(this.full, "Card" + i)
    const plate = Shapes.child(obj, "Plate", new vec3(0, 0, -0.3))
    const back = plate.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    back.size = new vec2(1, CARD_HEIGHT)
    back.cornerRadius = 1.1
    back.backgroundColor = CARD
    back.initialize()
    ;(plate.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).renderOrder = 41
    const name = Shapes.label(obj, "Name", "", CARD_NAME_SIZE, new vec3(0, 1.05, 0.2))
    const value = Shapes.label(obj, "Value", "", CARD_VALUE_SIZE, new vec3(0, -0.6, 0.2))
    name.textFill.color = MUTED
    name.renderOrder = value.renderOrder = 50
    obj.enabled = false
    return {obj, back, name, value}
  }

  private fillCards(detail: string): void {
    const shown = cardsFor(detail)
    const width = shown.length ? (PANEL_WIDTH - 2 * PAD - (shown.length - 1) * CARD_GAP) / shown.length : 1
    this.cards.forEach((c, i) => {
      c.obj.enabled = i < shown.length
      if (i >= shown.length) return
      c.back.size = new vec2(width, CARD_HEIGHT)
      c.name.text = shown[i].name
      c.value.text = shown[i].value
      c.value.textFill.color = shown[i].color
    })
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
    // The header's lines are centred together, level with the button where they are short.
    const top = -PAD - (this.block - this.textHeight) / 2
    place(this.title.getSceneObject(), PANEL_WIDTH / 2, top - this.titleLine / 2, 0.3)
    place(this.sub.getSceneObject(), PANEL_WIDTH / 2, top - this.titleLine - (this.subLines * this.subLine) / 2, 0.3)
    this.cards.forEach((c, i) => {
      const x = PAD + c.back.size.x / 2 + i * (c.back.size.x + CARD_GAP)
      place(c.obj, x, -PAD - this.block - GAP / 2 - CARD_HEIGHT / 2, 0.1)
    })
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
    this.foot.getSceneObject().enabled = this.hasControls
    place(this.foot.getSceneObject(), PANEL_WIDTH / 2, rows - 1.5 * PILL_HEIGHT - GAP - 0.4 - FOOT_LINE / 2, 0.3)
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

/** The lines under the first: joined where they are short enough to read as one. */
function smallLines(text: string): string[] {
  const lines = text.split("\n").slice(1)
  const joined = lines.join(" ")
  return lines.length > 1 && joined.length <= ONE_LINE ? [joined] : lines
}

/** The numbers line, as cards: the item's height, and beside it the child's reach where that decided. */
function cardsFor(detail: string): {name: string; value: string; color: vec4}[] {
  if (!detail) return []
  const [first, second] = detail.split(" · ")
  const height = /(\d+) cm/.exec(first)!
  const reach = /(\d+) cm/.exec(second)
  if (!reach) return [{name: second.charAt(0).toUpperCase() + second.slice(1), value: height[0] + " up", color: AMBER}]
  return [
    {name: "Item height", value: height[0], color: Number(height[1]) > Number(reach[1]) ? AMBER : MINT},
    {name: "Est. reach", value: reach[0], color: MINT},
  ]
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
