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

/** A round line along a path that stays near one upright plane, the same from every side. */
export function tubeMesh(path: (t: number) => vec3, radius: number, upTo: number = 1): RenderMesh {
  const segments = 48
  const sides = 8
  const along = path(1).sub(path(0))
  const flat = new vec3(along.x, 0, along.z)
  const aside = flat.length > 0.01 ? flat.normalize().cross(vec3.up()) : vec3.right()
  const ring = (i: number): vec3[] => {
    const t = (i / segments) * upTo
    const tangent = path(Math.min(1, t + 0.005)).sub(path(Math.max(0, t - 0.005))).normalize()
    const side = aside.sub(tangent.uniformScale(aside.dot(tangent))).normalize()
    const normal = side.cross(tangent).normalize()
    const centre = path(t)
    const points: vec3[] = []
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2
      points.push(centre.add(side.uniformScale(Math.cos(a) * radius)).add(normal.uniformScale(Math.sin(a) * radius)))
    }
    return points
  }
  const polys: Poly[] = []
  let before = ring(0)
  for (let i = 1; i <= segments; i++) {
    const next = ring(i)
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides
      polys.push({points: [before[k], before[j], next[j], next[k]]})
    }
    before = next
  }
  return polyMesh(polys)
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

/** A flat shape at a height from a convex ring of floor points: its fill and a rim inside its edge. */
export function outline(ring: {x: number; z: number}[], y: number, width: number): {fill: Poly[]; rim: Poly[]} {
  const cx = ring.reduce((n, p) => n + p.x, 0) / ring.length
  const cz = ring.reduce((n, p) => n + p.z, 0) / ring.length
  const outer = ring.map((p) => new vec3(p.x, y, p.z))
  const inner = ring.map((p) => {
    const away = Math.hypot(p.x - cx, p.z - cz) || 1
    return new vec3(p.x - ((p.x - cx) / away) * width, y + 0.1, p.z - ((p.z - cz) / away) * width)
  })
  const rim = outer.map((a, i) => {
    const j = (i + 1) % outer.length
    return {points: [a, outer[j], inner[j], inner[i]]}
  })
  return {fill: [{points: outer}], rim}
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

/**
 * A child's bare footprint, 14 cm long, flat, toes towards -z: round heel, narrow arch, wide ball
 * and five separate toes. side: -1 left, 1 right (the arch and big toe are on the inner side).
 */
export function footprintPolys(side: number): Poly[] {
  // Cross-sections of the sole from heel to ball: along the foot, inner edge, outer edge.
  const sole: [number, number, number][] = [
    [-7.0, -0.9, 0.9],
    [-6.4, -1.8, 1.8],
    [-5.4, -2.25, 2.25],
    [-4.0, -2.2, 2.25],
    [-2.6, -1.6, 2.15],
    [-1.2, -1.2, 2.15],
    [0.0, -1.35, 2.35],
    [1.1, -2.1, 2.65],
    [2.2, -2.7, 2.8],
    [3.0, -2.6, 2.35],
    [3.5, -1.7, 1.2],
  ]
  // side 0 is a print set on the line walked: it still needs a foot's width.
  const mirror = side || 1
  const at = (x: number, y: number) => new vec3(x * mirror, 0, -y)
  const polys: Poly[] = []
  for (let i = 0; i + 1 < sole.length; i++) {
    const [y0, in0, out0] = sole[i]
    const [y1, in1, out1] = sole[i + 1]
    polys.push({points: [at(in0, y0), at(out0, y0), at(out1, y1), at(in1, y1)]})
  }
  // Big toe to little toe: across, along, half width, half length.
  const toes: [number, number, number, number][] = [
    [-1.85, 5.5, 1.05, 1.45],
    [0.05, 5.75, 0.62, 0.85],
    [1.45, 5.4, 0.57, 0.78],
    [2.65, 4.75, 0.5, 0.7],
    [3.6, 3.85, 0.43, 0.6],
  ]
  return polys.concat(toes.map(([x, y, rx, ry]) => ellipse(x * mirror, y, rx, ry, true)))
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

/**
 * A black plate behind a label. On the display black is clear, so the room is not darkened: it only
 * takes away the arcs and outlines that would otherwise run through the words.
 */
export function plate(text: Text): void {
  const back = text.backgroundSettings
  back.enabled = true
  back.fill.color = new vec4(0, 0, 0, 1)
  back.margins = Rect.create(-0.8, 0.8, -0.5, 0.5)
  back.cornerRadius = 1
}
