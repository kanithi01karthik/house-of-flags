import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, draw } from '../public/art.js'
const room = layout(360, 236)
const { centers } = room

test('floor lights and symbols stay inside their panels and cleared machines stay dark', (t) => {
  const original = globalThis.document
  t.after(() => {
    globalThis.document = original
  })
  globalThis.document = { getElementById: (id) => id }
  const symbols = ['seven', 'cherry', 'lemon', 'grapes', 'bellSymbol', 'bar']
  function render(frame, tokens = []) {
    const pixels = new Map()
    const bulbs = []
    draw(
      {
        save() {},
        restore() {},
        fillRect() {},
        fillText() {},
        drawImage(id, sx, sy, sw, sh, x, y, w, h) {
          if (id === 'lights' && y > 10) {
            const center = centers.find((cx) => x >= cx - 12 && x + w <= cx + 12)
            assert.ok(center && y >= 74 && y + h <= 84, 'light overlaps the crown trim')
            bulbs.push(x + w / 2 - center)
          }
          if (!symbols.includes(id)) return
          assert.ok([64, 72, 80, 170, 178, 186, 276, 284, 292].includes(x))
          assert.equal(w, 6)
          assert.ok(y >= 114 && y + h <= 132)
          assert.ok(sy >= 0 && sy + sh <= 32)
          if (y <= 122 && y + h > 122) pixels.set(x, id)
        },
      },
      { x: 180, y: 202, row: 0, pose: 1 },
      tokens,
      frame,
      room,
    )
    const active = [0, 1, 3].filter((level) => !tokens.includes(level))
    assert.deepEqual(
      bulbs,
      active.flatMap(() => [-9, -3, 3, 9]),
    )
    return [...pixels.values()]
  }
  assert.deepEqual(render(0, [1, 3]), ['seven', 'seven', 'cherry'])
  const frames = Array.from({ length: 36 }, (_, i) => render(i + 1))
  for (let reel = 0; reel < 9; reel++)
    assert.deepEqual(new Set(frames.map((frame) => frame[reel])), new Set(symbols))
  assert.deepEqual(render(6, [0, 1, 2, 3]), [])
})
