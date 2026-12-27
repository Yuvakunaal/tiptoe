// The one panel: a status line, four age pills and a button, built from UI Kit components. It can be
// dragged by its top bar or empty background, and minimised to a gear with the answer under it.
// Sizes are cm at 100 cm from the eye. Black is transparent on this display, so nothing is black.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Interactor, InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {AGES, Age} from "./RouteLogic"
import * as Shapes from "./Shapes"

const PAD = 2
export const PILL_WIDTH = 7.25
export const PILL_HEIGHT = 4.5
const PILL_GAP = 1
export const PANEL_WIDTH = 4 * PILL_WIDTH + 3 * PILL_GAP + 2 * PAD
/** The status area: one line, or a line and a smaller one. It is never shorter than the minus button. */
const ONE_LINE = 2.2
const TWO_LINES = 4.4
const MINUS = 3
const GEAR = 5
const BUTTON_HEIGHT = 4.5
/** The pills' row is the panel's origin, so the controls stay put when the text changes. */
const BUTTON_Y = -(PILL_HEIGHT / 2 + PAD + BUTTON_HEIGHT / 2)
/** Half the room for the status, between the minus button and its mirror. */
const TEXT_HALF = PANEL_WIDTH / 2 - PAD - MINUS - 0.5
/** A first line about 2 cm tall, and a smaller second one. */
const FIRST_SIZE = 100
const SECOND_SIZE = 76
const SMALL_SIZE = 60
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
  onDragStart: (interactor: Interactor) => void
  onDrag: (interactor: Interactor) => void
  onDragEnd: () => void
}

export class Panel {
  readonly root: SceneObject
  private full: SceneObject
  private mini: SceneObject
  private backing: RoundedRectangle
  private backingObject: SceneObject
  private bar: SceneObject
  private barShape: BoxShape
  private handle: SceneObject
  private minus: SceneObject
  private gear: SceneObject
  private answer: Text
  private first: Text
  private second: Text
  private pills = new Map<Age, {obj: SceneObject; button: Button}>()
  private action: SceneObject
  private hasControls = false
  private small = false
  /** 0 open, 1 minimised. */
  private shrunk = 0
  private shown = ""
  dragging = false

  constructor(parent: SceneObject, private flat: Material, age: Age, private handlers: PanelHandlers, actionText: string) {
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
    this.buildBar()

    this.handle = Shapes.child(this.full, "Handle")
    this.addIcon(this.handle, [roundedBar(9, 0.6)], 0.75)

    this.first = Shapes.label(this.full, "Status", "", FIRST_SIZE, vec3.zero())
    this.second = Shapes.label(this.full, "StatusMore", "", SECOND_SIZE, vec3.zero())
    this.answer = Shapes.label(this.mini, "Answer", "", SMALL_SIZE, vec3.zero())
    for (const text of [this.first, this.second, this.answer]) {
      text.textFill.color = LIGHT
      text.renderOrder = 50
    }

    AGES.forEach((a, i) => {
      const x = (i - (AGES.length - 1) / 2) * (PILL_WIDTH + PILL_GAP)
      const obj = Shapes.child(this.full, "Age" + a, new vec3(x, 0, 0.1))
      const button = makeButton(obj, new vec3(PILL_WIDTH, PILL_HEIGHT, 1), a + " mo", 76)
      button.onTriggerUp.add(() => handlers.onAge(a))
      this.pills.set(a, {obj, button})
    })

    this.action = Shapes.child(this.full, "CheckButton", new vec3(0, BUTTON_Y, 0.1))
    makeButton(this.action, new vec3(PANEL_WIDTH - 2 * PAD, BUTTON_HEIGHT, 1), actionText, 86).onTriggerUp.add(() =>
      handlers.onAction()
    )

    this.minus = Shapes.child(this.full, "Minimise")
    makeButton(this.minus, new vec3(MINUS, MINUS, 1), "", 0).onTriggerUp.add(() => (this.small = true))
    this.addIcon(Shapes.child(this.minus, "Icon", new vec3(0, 0, 0.8)), [rectPoly(1.7, 0.4)], 1)

    this.gear = Shapes.child(this.mini, "Gear")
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

  /** One or two lines, split at a line break. */
  say(text: string): void {
    this.shown = text
    const lines = text.split("\n")
    this.first.text = lines[0]
    this.second.text = lines[1] || ""
    this.second.getSceneObject().enabled = lines.length > 1
    this.answer.text = lines.join(" ")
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
    const goal = this.small ? 1 : 0
    if (this.shrunk === goal) return
    const step = dt / SHRINK_SECONDS
    this.shrunk = goal > this.shrunk ? Math.min(goal, this.shrunk + step) : Math.max(goal, this.shrunk - step)
    this.placeShrink()
  }

  /** The open panel. */
  get openBounds(): Bounds {
    const half = PANEL_WIDTH / 2
    const top = !this.hasControls ? ONE_LINE / 2 + PAD : PILL_HEIGHT / 2 + PAD + this.block + PAD
    const bottom = this.hasControls ? BUTTON_Y - BUTTON_HEIGHT / 2 - PAD : -top
    return {left: -half, right: half, top, bottom}
  }

  /** The open panel at its tallest, with two lines of status: what placing it must allow for. */
  get tallBounds(): Bounds {
    const b = this.openBounds
    return this.hasControls ? {...b, top: PILL_HEIGHT / 2 + PAD + TWO_LINES + PAD} : b
  }

  /** What is on show now. */
  get bounds(): Bounds {
    if (!this.small) return this.openBounds
    const y = this.gearY
    const half = Math.max(GEAR / 2, this.answer.text ? textHalfWidth(this.answer) : 0)
    return {left: -half, right: half, top: y + GEAR / 2, bottom: y - GEAR / 2 - 2}
  }

  /** A button, the bar or the gear is aimed at or held. */
  inUse(): boolean {
    if (this.dragging) return true
    if (!this.hasControls) return false
    const all = [this.action, this.minus, this.gear, this.bar]
    this.pills.forEach((p) => all.push(p.obj))
    return all.some((obj) => {
      if (!obj.isEnabledInHierarchy) return false
      const i = obj.getComponent(Interactable.getTypeName()) as Interactable
      return i.hoveringInteractor !== InteractorInputType.None || i.triggeringInteractor !== InteractorInputType.None
    })
  }

  /** How far the widest status reaches past the room for it (cm); 0 or less fits. */
  textOverflow(): number {
    const texts = [this.first, this.second].filter((t) => t.getSceneObject().enabled && t.text)
    return texts.length ? Math.max(...texts.map((t) => textHalfWidth(t) - TEXT_HALF)) : 0
  }

  private get block(): number {
    const lines = !this.shown ? 0 : this.shown.indexOf("\n") < 0 ? ONE_LINE : TWO_LINES
    return Math.max(MINUS, lines)
  }

  /** The gear sits at the top middle of where the panel was. */
  private get gearY(): number {
    return this.openBounds.top - GEAR / 2
  }

  private buildBar(): void {
    this.bar = Shapes.child(this.full, "PanelBar")
    const collider = this.bar.createComponent("Physics.ColliderComponent") as ColliderComponent
    this.barShape = Shape.createBoxShape()
    collider.shape = this.barShape
    const interactable = this.bar.createComponent(Interactable.getTypeName()) as Interactable
    interactable.onDragStart.add((e) => {
      this.dragging = true
      this.handlers.onDragStart(e.interactor)
    })
    interactable.onDragUpdate.add((e) => this.dragging && this.handlers.onDrag(e.interactor))
    const end = () => {
      if (!this.dragging) return
      this.dragging = false
      this.handlers.onDragEnd()
    }
    interactable.onDragEnd.add(end)
    interactable.onTriggerCanceled.add(end)
  }

  private addIcon(parent: SceneObject, polys: Shapes.Poly[], alpha: number): void {
    const material = Shapes.flatMaterial(this.flat, new vec4(1, 1, 1, alpha))
    material.mainPass.depthTest = false
    Shapes.addVisual(parent, Shapes.polyMesh(polys), material, 52)
  }

  private layout(): void {
    const {top, bottom} = this.openBounds
    this.backing.size = new vec2(PANEL_WIDTH, top - bottom)
    this.backingObject.getTransform().setLocalPosition(new vec3(0, (top + bottom) / 2, -0.6))
    // Behind the buttons, so that a press on one never starts a drag.
    this.bar.getTransform().setLocalPosition(new vec3(0, (top + bottom) / 2, -1.2))
    this.barShape.size = new vec3(PANEL_WIDTH, top - bottom, 0.6)
    this.bar.enabled = this.hasControls
    this.handle.enabled = this.hasControls
    this.handle.getTransform().setLocalPosition(new vec3(0, top - PAD / 2, 0.3))
    this.minus.enabled = this.hasControls
    this.minus.getTransform().setLocalPosition(new vec3(-PANEL_WIDTH / 2 + PAD + MINUS / 2, top - PAD - MINUS / 2, 0.1))
    const textTop = this.hasControls ? top - PAD : ONE_LINE / 2
    const two = this.shown.indexOf("\n") >= 0
    // One line sits level with the minus button.
    const firstY = two ? textTop - ONE_LINE / 2 : textTop - (this.hasControls ? MINUS : ONE_LINE) / 2
    this.first.getSceneObject().getTransform().setLocalPosition(new vec3(0, firstY, 0.3))
    this.second.getSceneObject().getTransform().setLocalPosition(new vec3(0, textTop - TWO_LINES + 0.8, 0.3))
    this.pills.forEach((p) => (p.obj.enabled = this.hasControls))
    this.action.enabled = this.hasControls
    this.gear.getTransform().setLocalPosition(new vec3(0, this.gearY, 0.1))
    this.answer.getSceneObject().getTransform().setLocalPosition(new vec3(0, this.gearY - GEAR / 2 - 1.2, 0.3))
    this.placeShrink()
  }

  private placeShrink(): void {
    const k = this.shrunk * this.shrunk * (3 - 2 * this.shrunk)
    const open = Math.max(0.001, 1 - k)
    const full = this.full.getTransform()
    full.setLocalScale(vec3.one().uniformScale(open))
    full.setLocalPosition(new vec3(0, this.gearY * k, 0))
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

function roundedBar(w: number, h: number): Shapes.Poly {
  const points: vec3[] = []
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2
    const x = Math.cos(a) * (h / 2) + (Math.cos(a) >= 0 ? 1 : -1) * (w / 2 - h / 2)
    points.push(new vec3(x, Math.sin(a) * (h / 2), 0))
  }
  return {points}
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
