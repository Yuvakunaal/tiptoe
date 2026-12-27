// The one panel: a status line, three age pills and a button, built from UI Kit components.
// Sizes are cm at 100 cm from the eye. Black is transparent on this display, so nothing is black.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {RoundedRectangleVisual} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual"
import {Age} from "./RouteLogic"
import * as Shapes from "./Shapes"

const PAD = 2
export const PILL_WIDTH = 8.3
export const PILL_HEIGHT = 4.5
export const PANEL_WIDTH = 3 * PILL_WIDTH + 4 * PAD
/** The status area: one line, or a line and a smaller one. The panel is only as tall as its text. */
const ONE_LINE = 2.2
const TWO_LINES = 4.4
const BUTTON_HEIGHT = 4.5
/** The pills' row is the panel's origin, so the controls stay put when the text changes. */
const BUTTON_Y = -(PILL_HEIGHT / 2 + PAD + BUTTON_HEIGHT / 2)
/** A first line about 2 cm tall, and a smaller second one. */
const FIRST_SIZE = 100
const SECOND_SIZE = 76
const RADIUS = 2.5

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

export const AGE_LIST: Age[] = [18, 24, 36]

/** A UI Kit button in the panel's colours, with a clear hover (lighter, outlined) and press (darker, smaller). */
export function makeButton(obj: SceneObject, size: vec3, text: string, textSize: number): Button {
  const button = obj.createComponent(Button.getTypeName()) as Button
  button.setVariant({theme: "System3", shape: "Rectangle", style: "Primary"})
  button.size = size
  button.initialize()
  button.cornerRadius = size.y / 2
  button.renderOrder = 45
  const content = addContentToElement(obj, {text, textSize})
  content.useTextColorOverride = true
  content.textColorOverride = LIGHT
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

export class Panel {
  readonly root: SceneObject
  private backing: RoundedRectangle
  private backingObject: SceneObject
  private first: Text
  private second: Text
  private pills = new Map<Age, {obj: SceneObject; button: Button}>()
  private action: SceneObject
  private full = false
  private shown = ""

  constructor(parent: SceneObject, age: Age, onAge: (age: Age) => void, onAction: () => void, actionText: string) {
    this.root = Shapes.child(parent, "Panel")

    const back = (this.backingObject = Shapes.child(this.root, "Backing"))
    this.backing = back.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.backing.size = new vec2(PANEL_WIDTH, 1)
    this.backing.cornerRadius = RADIUS
    this.backing.backgroundColor = BACKING
    this.backing.initialize()
    ;(back.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).renderOrder = 40

    this.first = Shapes.label(this.root, "Status", "", FIRST_SIZE, vec3.zero())
    this.second = Shapes.label(this.root, "StatusMore", "", SECOND_SIZE, vec3.zero())
    for (const text of [this.first, this.second]) {
      text.textFill.color = LIGHT
      text.renderOrder = 50
    }

    AGE_LIST.forEach((a, i) => {
      const obj = Shapes.child(this.root, "Age" + a, new vec3((i - 1) * (PILL_WIDTH + PAD), 0, 0.1))
      const button = makeButton(obj, new vec3(PILL_WIDTH, PILL_HEIGHT, 1), a + " mo", 86)
      button.onTriggerUp.add(() => onAge(a))
      this.pills.set(a, {obj, button})
    })

    this.action = Shapes.child(this.root, "CheckButton")
    const button = makeButton(this.action, new vec3(PANEL_WIDTH - 2 * PAD, BUTTON_HEIGHT, 1), actionText, 86)
    button.onTriggerUp.add(() => onAction())

    this.setAge(age)
    this.say("")
  }

  /** The status only, before there is anything to choose; then the whole panel. */
  setControls(on: boolean): void {
    if (on === this.full) return
    this.full = on
    this.say(this.shown)
  }

  get controls(): boolean {
    return this.full
  }

  /** One or two lines, split at a line break. */
  say(text: string): void {
    this.shown = text
    const lines = text.split("\n")
    this.first.text = lines[0]
    this.second.text = lines[1] || ""
    this.second.getSceneObject().enabled = lines.length > 1
    this.layout()
    const block = lines.length > 1 ? TWO_LINES : ONE_LINE
    const top = this.top - PAD
    this.first.getSceneObject().getTransform().setLocalPosition(new vec3(0, top - ONE_LINE / 2, 0.3))
    this.second.getSceneObject().getTransform().setLocalPosition(new vec3(0, top - block + 0.8, 0.3))
  }

  get status(): string {
    return this.shown
  }

  setAge(age: Age): void {
    this.pills.forEach((p, a) => paint(p.button, a === age))
  }

  setActionText(text: string): void {
    textOf(this.action)!.text = text
  }

  get halfWidth(): number {
    return PANEL_WIDTH / 2
  }

  /** The backing's top and bottom edges, in cm from the origin. */
  get top(): number {
    // With nothing to say the panel closes up round its controls.
    const block = !this.shown ? 0 : this.shown.indexOf("\n") < 0 ? ONE_LINE + PAD : TWO_LINES + PAD
    return this.full ? PILL_HEIGHT / 2 + block + PAD : ONE_LINE / 2 + PAD
  }

  get bottom(): number {
    return this.full ? BUTTON_Y - BUTTON_HEIGHT / 2 - PAD : -this.top
  }

  /** A pill or the button is aimed at or held. */
  inUse(): boolean {
    if (!this.full) return false
    const all = [this.action]
    this.pills.forEach((p) => all.push(p.obj))
    return all.some((obj) => {
      const i = obj.getComponent(Interactable.getTypeName()) as Interactable
      return i.hoveringInteractor !== InteractorInputType.None || i.triggeringInteractor !== InteractorInputType.None
    })
  }

  /** How far the widest text reaches past the space inside the padding (cm); 0 or less fits. */
  textOverflow(): number {
    const texts = [this.first, this.second].filter((t) => t.getSceneObject().enabled)
    return Math.max(
      ...texts.map((t) => {
        const box = t.getBoundingBox()
        return Math.max(-box.left, box.right) - (PANEL_WIDTH / 2 - PAD / 2)
      })
    )
  }

  private layout(): void {
    this.backing.size = new vec2(PANEL_WIDTH, this.top - this.bottom)
    const back = this.backingObject.getTransform()
    back.setLocalPosition(new vec3(0, (this.top + this.bottom) / 2, -0.6))
    this.pills.forEach((p) => (p.obj.enabled = this.full))
    this.action.getTransform().setLocalPosition(new vec3(0, BUTTON_Y, 0.1))
    this.action.enabled = this.full
  }
}
