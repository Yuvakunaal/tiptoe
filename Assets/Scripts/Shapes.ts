// Small mesh and text builders. Everything is unlit and light: black is transparent on the display.

export type Poly = {points: vec3[]}

export function flatMaterial(source: Material, color: vec4): Material {
  const mat = source.clone()
  const pass = mat.mainPass
  pass.baseColor = color
  pass.blendMode = BlendMode.PremultipliedAlphaAuto
  pass.depthWrite = false
  pass.twoSided = true
  return mat
}

/** Convex polygons, fan triangulated, in one mesh. */
export function polyMesh(polys: Poly[]): RenderMesh {
  const builder = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3},
    {name: "texture0", components: 2},
  ])
  builder.topology = MeshTopology.Triangles
  builder.indexType = MeshIndexType.UInt16
  let base = 0
  for (const poly of polys) {
    for (const p of poly.points) builder.appendVerticesInterleaved([p.x, p.y, p.z, 0, 0, 1, 0, 0])
    for (let i = 1; i < poly.points.length - 1; i++) builder.appendIndices([base, base + i, base + i + 1])
    base += poly.points.length
  }
  builder.updateMesh()
  return builder.getMesh()
}

export function addVisual(obj: SceneObject, mesh: RenderMesh, material: Material, order: number = 0): RenderMeshVisual {
  const visual = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
  visual.mesh = mesh
  visual.mainMaterial = material
  visual.renderOrder = order
  return visual
}

export function child(parent: SceneObject, name: string, position: vec3 = vec3.zero()): SceneObject {
  const obj = global.scene.createSceneObject(name)
  obj.setParent(parent)
  obj.layer = parent.layer
  obj.getTransform().setLocalPosition(position)
  return obj
}

/** Ellipse in the XY plane, or flat on the floor (XZ, with +y of the shape pointing to -z). */
export function ellipse(cx: number, cy: number, rx: number, ry: number, flat: boolean, lift: number = 0): Poly {
  const points: vec3[] = []
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const x = cx + Math.cos(a) * rx
    const y = cy + Math.sin(a) * ry
    points.push(flat ? new vec3(x, lift, -y) : new vec3(x, y, lift))
  }
  return {points}
}

export function ringPolys(inner: number, outer: number): Poly[] {
  const polys: Poly[] = []
  const n = 40
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const b = ((i + 1) / n) * Math.PI * 2
    const at = (r: number, t: number) => new vec3(Math.cos(t) * r, Math.sin(t) * r, 0)
    polys.push({points: [at(inner, a), at(outer, a), at(outer, b), at(inner, b)]})
  }
  return polys
}

export function rect(w: number, h: number): Poly {
  return {
    points: [new vec3(-w / 2, -h / 2, 0), new vec3(w / 2, -h / 2, 0), new vec3(w / 2, h / 2, 0), new vec3(-w / 2, h / 2, 0)],
  }
}

/** Box standing on y = 0, centred on x/z. */
export function boxFaces(w: number, h: number, d: number): Poly[] {
  const x = w / 2
  const z = d / 2
  const v = (a: number, b: number, c: number) => new vec3(a, b, c)
  return [
    {points: [v(-x, 0, z), v(x, 0, z), v(x, h, z), v(-x, h, z)]},
    {points: [v(-x, h, z), v(x, h, z), v(x, h, -z), v(-x, h, -z)]},
    {points: [v(-x, 0, -z), v(-x, 0, z), v(-x, h, z), v(-x, h, -z)]},
    {points: [v(x, 0, z), v(x, 0, -z), v(x, h, -z), v(x, h, z)]},
  ]
}

export function shift(polys: Poly[], by: vec3): Poly[] {
  return polys.map((p) => ({points: p.points.map((v) => v.add(by))}))
}

/** Thin strips along the box edges so the block's outline reads from across the room. */
export function boxEdges(w: number, h: number, d: number, t: number = 0.8): Poly[] {
  const x = w / 2
  const z = d / 2
  const strip = (a: vec3, b: vec3, off: vec3): Poly => ({points: [a, b, b.add(off), a.add(off)]})
  const up = new vec3(0, t, 0)
  const side = new vec3(t, 0, 0)
  const back = new vec3(0, 0, -t)
  return [
    strip(new vec3(-x, 0, z), new vec3(x, 0, z), up),
    strip(new vec3(-x, h - t, z), new vec3(x, h - t, z), up),
    strip(new vec3(-x, 0, z), new vec3(-x, h, z), side),
    strip(new vec3(x - t, 0, z), new vec3(x - t, h, z), side),
    strip(new vec3(-x, h, -z + t), new vec3(x, h, -z + t), back),
    strip(new vec3(-x, h, z), new vec3(-x, h, -z), side),
    strip(new vec3(x - t, h, z), new vec3(x - t, h, -z), side),
  ]
}

/** A child's footprint, 12 cm long, flat, toes towards -z. side: -1 left, 1 right. */
export function footprintPolys(side: number, scale: number = 1, lift: number = 0): Poly[] {
  const s = scale
  const e = (x: number, y: number, rx: number, ry: number) => ellipse(x * s, y * s, rx * s, ry * s, true, lift)
  const toes: [number, number, number][] = [
    [-1.9, 4.5, 1.15],
    [-0.2, 5.1, 0.85],
    [1.1, 4.8, 0.75],
    [2.2, 4.2, 0.65],
    [3.0, 3.3, 0.55],
  ]
  return [e(0, -3.7, 2.1, 2.3), e(0.3, -1.3, 1.5, 2.4), e(0, 1.4, 2.8, 2.2)].concat(
    toes.map((t) => e(t[0] * side, t[1], t[2], t[2]))
  )
}

/** A small hand, about 7 cm, upright in the XY plane. */
export function handPolys(): Poly[] {
  const e = (x: number, y: number, rx: number, ry: number) => ellipse(x, y, rx, ry, false)
  return [
    e(0, -0.8, 2.3, 2.3),
    e(-2.9, -0.4, 0.65, 1.3),
    e(-1.6, 2.2, 0.6, 1.6),
    e(-0.2, 2.8, 0.6, 1.7),
    e(1.2, 2.5, 0.6, 1.6),
    e(2.4, 1.5, 0.55, 1.3),
  ]
}

export function label(parent: SceneObject, name: string, text: string, size: number, position: vec3): Text {
  const obj = child(parent, name, position)
  const t = obj.createComponent("Component.Text") as Text
  t.text = text
  t.size = size
  t.textFill.color = new vec4(0.95, 0.98, 1, 1)
  t.horizontalAlignment = HorizontalAlignment.Center
  t.verticalAlignment = VerticalAlignment.Center
  t.horizontalOverflow = HorizontalOverflow.Overflow
  t.verticalOverflow = VerticalOverflow.Overflow
  t.depthTest = false
  t.renderOrder = 20
  return t
}
