import test from 'node:test'
import assert from 'node:assert/strict'
import { approachY, cameraTop, passage, route, layout, move, nearbyCabinet } from '../public/art.js'
const room = layout(360, 236)
const { centers } = room

test('walking changes stride by distance, faces all four ways and rests in the center pose', () => {
  const actor = { x: 180, y: 192, row: 0, distance: 0, pose: 1 }
  const strides = []
  for (let i = 0; i < 4; i++) {
    move(actor, i ? 10 : 1, 0, false, room)
    strides.push(actor.pose)
  }
  assert.deepEqual(strides, [2, 1, 0, 1])
  assert.equal(actor.row, 2)
  move(actor, 0, -5, false, room)
  assert.equal(actor.row, 3)
  move(actor, -5, 0, false, room)
  assert.equal(actor.row, 1)
  move(actor, 0, 5, false, room)
  assert.equal(actor.row, 0)
  move(actor, 0, 0, false, room)
  assert.equal(actor.pose, 1)
  move(actor, 8, 0, true, room)
  assert.equal(actor.pose, 1)
  actor.x = 318
  move(actor, 4, 0, false, room)
  assert.equal(actor.x, 318)
  assert.equal(actor.distance, 0)
})

test('the interaction radius includes exactly 24 pixels around each cabinet', () => {
  centers.forEach((x, i) => {
    for (const offset of [23, 24, 25]) {
      assert.equal(nearbyCabinet({ x, y: approachY + offset }, room), offset > 24 ? -1 : i)
      assert.equal(nearbyCabinet({ x: x - offset, y: approachY }, room), offset > 24 ? -1 : i)
    }
  })
  assert.equal(nearbyCabinet({ x: 180, y: 202 }, room), -1)
})

test('wide and portrait rooms fit the viewport and keep every cabinet reachable', () => {
  for (const [width, height] of [[1920, 934], [390, 600], [844, 214]]) {
    const room = layout(width, height)
    assert.ok(Math.abs(room.width / room.height - width / height) < 0.005)
    if (height > width) assert.ok(room.width <= 320, 'portrait zoom keeps the player large')
    const actor = { x: room.centers[1], y: 202, distance: 0 }
    move(actor, 9999, 9999, false, room)
    assert.ok(actor.x < room.width && actor.y + cameraTop(room, actor) < room.height)
    room.centers.forEach((x, i) => {
      move(actor, x - actor.x, approachY - actor.y, false, room)
      assert.equal(nearbyCabinet(actor, room), i)
    })
  }
})

test('each floor has a walkable passage and blocks movement through the side rooms’ walls', () => {
  for (const floor of [0, 1, 2]) {
    const actor = { x: 45, y: 210, distance: 0 }
    move(actor, 0, 100, false, room, floor)
    assert.equal(actor.y, 231)
    move(actor, passage(room, floor) - actor.x, 0, false, room, floor)
    move(actor, 0, 30, false, room, floor)
    move(actor, 80, 0, false, room, floor)
    assert.equal(actor.x, passage(room, floor) + 22)
    move(actor, 0, 110, false, room, floor)
    assert.equal(actor.y, 371)
    assert.ok(cameraTop(room, actor) < 0)
  }
})

test('Connect routes from either side room to every cabinet', () => {
  for (const start of [50, 310]) {
    for (const [target, center] of room.centers.entries()) {
      const actor = { x: start, y: 357, distance: 0 }
      for (let i = 0; i < 150; i++) {
        const [x, y] = route(room, actor, target)
        const distance = Math.hypot(x - actor.x, y - actor.y)
        if (!distance) break
        const step = Math.min(1, 5 / distance)
        move(actor, (x - actor.x) * step, (y - actor.y) * step, false, room)
      }
      assert.equal(actor.x, center)
      assert.equal(actor.y, approachY)
    }
  }
})
