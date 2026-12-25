// Run from the repo root: node --test tests/route.test.ts
// The room below copies the positions in Assets/Scene.scene and the sizes in Tiptoe.ts.
import {test} from "node:test"
import assert from "node:assert/strict"
import {planRoute} from "../Assets/Scripts/RouteLogic.ts"
import type {Age, Surface} from "../Assets/Scripts/RouteLogic.ts"

const START = {x: -55, d: 280}
const BOX: Surface = {id: "box", x: -55, d: 346, halfW: 8, halfD: 5, h: 170}
const CHAIR: Surface = {id: "chair", x: -12, d: 310, halfW: 19, halfD: 19, h: 45}
const TOYBOX: Surface = {id: "toybox", x: 45, d: 310, halfW: 23, halfD: 18, h: 45}
const COUNTER: Surface = {id: "counter", x: 10, d: 357.5, halfW: 50, halfD: 27.5, h: 95}

/** Dragged towards the viewer, more than 30 cm from the counter. */
const away = (s: Surface): Surface => ({...s, d: 255})

const room = (chair = CHAIR, toyBox = TOYBOX) => [chair, toyBox, COUNTER]
const plan = (surfaces: Surface[], age: Age, current: string[] = []) => planRoute(surfaces, BOX, age, START, current)

test("18 months: climbs the chair and stops short", () => {
  const {route, steps} = plan(room(), 18)
  assert.deepEqual(route, {ids: ["chair"], reaches: false})
  assert.equal(Math.max(...steps.map((s) => s.h)), CHAIR.h)
})

for (const age of [24, 36] as Age[]) {
  test(`${age} months: chair, then counter, reaches the box`, () => {
    const {route, steps} = plan(room(), age)
    assert.deepEqual(route, {ids: ["chair", "counter"], reaches: true})
    assert.equal(Math.max(...steps.map((s) => s.h)), COUNTER.h)
  })
}

test("chair moved: goes by the toy box", () => {
  assert.deepEqual(plan(room(away(CHAIR)), 24, ["chair", "counter"]).route, {ids: ["toybox", "counter"], reaches: true})
})

for (const age of [18, 24, 36] as Age[]) {
  test(`no route at ${age} months with chair and toy box away: no footprints`, () => {
    assert.deepEqual(plan(room(away(CHAIR), away(TOYBOX)), age), {route: {ids: [], reaches: false}, steps: []})
  })
}

test("18 months: a short climb is not shown when 24 months could not get there either", () => {
  const farCounter = {...COUNTER, d: 600}
  assert.deepEqual(plan([CHAIR, TOYBOX, farCounter], 18).steps, [])
})

test("keeps the current route while it still works", () => {
  // With both blocks in place the chair route is preferred, but the toy box route is already showing.
  assert.deepEqual(plan(room(), 24).route.ids, ["chair", "counter"])
  assert.deepEqual(plan(room(), 24, ["toybox", "counter"]).route.ids, ["toybox", "counter"])
  assert.deepEqual(plan(room(), 36, ["toybox", "counter"]).route.ids, ["toybox", "counter"])
})

test("drops the current route once it stops working", () => {
  assert.deepEqual(plan(room(CHAIR, away(TOYBOX)), 24, ["toybox", "counter"]).route.ids, ["chair", "counter"])
})
