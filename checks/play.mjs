import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createServer } from '../server.js'
import { request } from './request.mjs'
import { solve } from './solve.mjs'

const html = await readFile('public/index.html', 'utf8')
const { JSDOM } = createRequire(import.meta.url)('jsdom')
const { window: w } = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true })
const rolls = [0, 12, 18]
const server = createServer({ db: new DatabaseSync(':memory:'), random: (n) => rolls.shift() ?? n - 1 })
const $ = (id) => w.document.getElementById(id)
let cookie = ''
let stall = false,
  throttle = false,
  stalledId
Object.assign(globalThis, {
  window: w,
  document: w.document,
  localStorage: w.localStorage,
  matchMedia: () => ({ matches: !process.env.MOTION }),
  requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 16),
  fetch: async (path, options = {}) => {
    if (throttle) {
      throttle = false
      return Response.json({ error: 'Slow down for a few seconds.' }, { status: 429 })
    }
    const res = await request(
      server,
      path,
      options.method || 'GET',
      { cookie, origin: 'http://localhost', 'content-type': 'application/json' },
      options.body,
    )
    cookie = res.headers['set-cookie']?.split(';')[0] ?? cookie
    if (stall) {
      stall = false
      stalledId = JSON.parse(options.body).id
      return {
        ok: true,
        json: () =>
          new Promise((_, reject) => {
            options.signal.addEventListener('abort', () => reject(Error('timed out')))
          }),
      }
    }
    if (stalledId) {
      assert.equal(JSON.parse(options.body).id, stalledId)
      stalledId = null
    }
    return new Response(res.body, { status: res.status })
  },
})
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.showModal = () => dialog.setAttribute('open', '')
  dialog.close = () => {
    dialog.removeAttribute('open')
    dialog.dispatchEvent(new w.Event('close'))
  }
}
const transitions = []
const cabinetMoves = []
w.HTMLElement.prototype.animate = function (frames, options) {
  if (options.id === 'cabinet') cabinetMoves.push([this.id || this.className, frames, options])
  else transitions.push([this.id, options.direction])
  return { finished: Promise.resolve() }
}
const painted = new Set()
const lampPhases = new Set()
const walkFrames = new Set()
let floorLabels = []
let keyPrompt = false
let capCount = 0
let reveal = 0
const labelFrames = []
const idleReel = new Set()
const motion = !!process.env.MOTION
w.HTMLImageElement.prototype.decode = async function () {
  const result = await request(server, this.getAttribute('src'), 'GET', {})
  assert.equal(result.headers['content-type'], 'image/png')
  assert.equal(result.body.toString('ascii', 1, 4), 'PNG')
}
// Check layer placement, source uploads and context loss. jsdom does not execute GLSL.
const uploads = new Set()
const filters = new Map()
const crtSettings = new Map()
let resizeFloor
if (motion) {
  w.WebGLRenderingContext = class {}
  w.ResizeObserver = class {
    constructor(callback) {
      this.callback = callback
    }
    observe(el) {
      if (el.id === 'floor') resizeFloor = (width, height) => this.callback([{ contentRect: { width, height } }])
      this.callback([{ contentRect: { width: 720, height: 472 } }])
    }
    disconnect() {}
  }
}
w.HTMLCanvasElement.prototype.getContext = function (type) {
  if (type === 'webgl') {
    return new Proxy(
      {
        TEXTURE_MIN_FILTER: 0x2801,
        TEXTURE_MAG_FILTER: 0x2800,
        NEAREST: 0x2600,
        LINEAR: 0x2601,
        texParameteri(target, key, value) {
          if (key === this.TEXTURE_MIN_FILTER || key === this.TEXTURE_MAG_FILTER) filters.set(key, value)
        },
        getUniformLocation(program, name) {
          return name
        },
        uniform1f(name, value) {
          if (!crtSettings.has(this)) crtSettings.set(this, new Map())
          crtSettings.get(this).set(name, value)
        },
        texImage2D(...args) {
          uploads.add(args.at(-1).id)
        },
        getProgramParameter() {
          return true
        },
      },
      { get: (target, key) => target[key] ?? (() => {}) },
    )
  }
  const face = this.id === 'face'
  return {
    fillRect() {},
    save() {},
    translate() {},
    beginPath() {},
    rect(x, y, width) {
      reveal = width
    },
    clip() {},
    restore() {},
    drawImage(img, sx, sy, sw, sh, x, y) {
      if (img.id === 'tiles' && sy === 336 && sw === 2) {
        assert.equal(sx, capCount === 0 ? 400 : 430)
        capCount++
      }
      if (img.id === 'walker') labelFrames.push([capCount, reveal])
      if (face && img.id === 'lights' && x === 56 && y === 32) lampPhases.add(this.globalAlpha)
      if (x === 64 && y === 114 && sw === 32 && img.id !== 'tiles') idleReel.add(img.id + ',' + sy)
      if (img.id === 'walker') walkFrames.add(sx + ',' + sy)
      painted.add(img.id)
    },
    fillText(text) {
      if (['STAIRS', '1F', '2F', '3F', 'CASH OFFICE', 'CLOAKROOM', 'GREEN ROOM', 'PIANO BAR', 'SKY GARDEN', 'LOOKOUT'].includes(text)) return
      if (['HOUSE OF FLAGS', 'BLUE NOTE', 'MOON DECK'].includes(text)) {
        floorLabels = []
        keyPrompt = false
        capCount = reveal = 0
      } else if (text === 'E') keyPrompt = true
      else {
        assert.equal(this.globalAlpha, 1)
        floorLabels.push(text)
      }
    },
  }
}
async function wait(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return
    await new Promise((r) => setTimeout(r, 20))
  }
  throw Error('Timed out: ' + check)
}
function pointer(id, type, pointerType, clientY = 0) {
  const event = new w.MouseEvent(type, { clientY, detail: 1, bubbles: true, cancelable: true })
  if (pointerType) Object.defineProperty(event, 'pointerType', { value: pointerType })
  return $(id).dispatchEvent(event)
}
function outsideClick(id) {
  assert.ok(pointer(id, 'pointerdown', 'mouse'))
  assert.ok(pointer(id, 'mousedown'))
  pointer(id, 'click', 'mouse')
}
function mouseClick(id) {
  assert.equal(pointer(id, 'pointerdown', 'mouse'), false)
  assert.equal(pointer(id, 'mousedown'), false)
  assert.equal(pointer(id, 'click', 'mouse'), false)
  assert.equal(pointer(id, 'click'), false)
}
async function loseReply(action) {
  const schedule = globalThis.setTimeout
  globalThis.setTimeout = (fn, ms) => schedule(fn, ms === 12000 ? 25 : ms)
  stall = true
  try {
    action()
    await wait(() => !$('retryBox').hidden)
    assert.equal($('back').disabled, false)
  } finally {
    globalThis.setTimeout = schedule
  }
}
async function send(command) {
  $('cmd').focus()
  $('cmd').value = command
  $('shell').dispatchEvent(new w.Event('submit', { cancelable: true }))
  assert.equal($('cmd').disabled, false, 'keep the input enabled for keyboard focus')
  await wait(() => !$('send').disabled)
  return $('log').lastElementChild.textContent
}
document.fullscreenEnabled = true
document.documentElement.requestFullscreen = async () => {
  document.fullscreenElement = document.documentElement
  document.dispatchEvent(new w.Event('fullscreenchange'))
}
document.exitFullscreen = async () => {
  document.fullscreenElement = null
  document.dispatchEvent(new w.Event('fullscreenchange'))
}
await import('../public/game.js')
await wait(() => !$('practice').disabled)
outsideClick('practice')
await wait(() => !$('hud').hidden)
await new Promise((r) => setTimeout(r, 50))
for (const id of ['walker', 'slots', 'lights', 'tiles', 'seven', 'cherry']) assert.ok(painted.has(id), id)
assert.equal(document.querySelectorAll('.crt-output').length, motion ? 2 : 0)
if (motion) {
  assert.equal(filters.get(0x2801), 0x2600)
  assert.equal(filters.get(0x2800), 0x2600)
  assert.deepEqual(uploads, new Set(['room', 'face']))
  const overlay = $('room').nextElementSibling
  assert.equal(overlay.width, 720)
  assert.equal(overlay.height, 472)
}
assert.equal($('motion').getAttribute('aria-pressed'), String(motion))
assert.deepEqual(floorLabels, [])
assert.equal(keyPrompt, false)
w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'e' }))
assert.ok(!$('terminal').hasAttribute('open'))
const previousSettings = [...crtSettings.values()].map((settings) => new Map(settings))
mouseClick('cab0')
assert.ok(!document.querySelector('dialog[open]'))
w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'w' }))
await wait(() => floorLabels.includes('DOUBLE DOWN') && reveal === 76)
w.dispatchEvent(new w.KeyboardEvent('keyup', { key: 'w' }))
assert.deepEqual(floorLabels, ['DOUBLE DOWN'])
assert.ok(keyPrompt)
w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 's' }))
await wait(() => !floorLabels.length && capCount === 0)
assert.equal(keyPrompt, false)
w.dispatchEvent(new w.KeyboardEvent('keyup', { key: 's' }))
const widths = labelFrames
  .filter(([caps]) => caps)
  .map(([caps, width]) => {
    assert.equal(caps, 2)
    return width
  })
const changes = widths.filter((width, i) => width !== widths[i - 1])
if (motion) {
  assert.equal(changes[0], 0)
  assert.ok(changes.some((width) => width > 0 && width < 76))
  assert.deepEqual(changes, [...changes].reverse())
} else assert.deepEqual(changes, [76])
if (!motion) {
  await new Promise((r) => setTimeout(r, 180))
  assert.equal(idleReel.size, 1)
  outsideClick('motion')
}
await wait(() => idleReel.size >= 4)
assert.deepEqual([...crtSettings.values()], previousSettings, 'CRT stays steady while the reels animate')
assert.equal($('balance').textContent, '1,000')
w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'd' }))
await wait(() => [0, 20, 40].every((x) => walkFrames.has(x + ',64')))
w.dispatchEvent(new w.KeyboardEvent('keyup', { key: 'd' }))
walkFrames.clear()
if (!motion) $('motion').click()
for (const level of [0, 1, 2, 3]) {
  Object.assign(w, { innerWidth: [320, 844, 768, 1280][level], innerHeight: [640, 390, 1024, 800][level] })
  w.dispatchEvent(new w.Event('resize'))
  if (level === 1) {
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'd' }))
    await wait(() => keyPrompt)
    w.dispatchEvent(new w.KeyboardEvent('keyup', { key: 'd' }))
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'e' }))
  } else if (level === 0) {
    pointer('cab0', 'pointerdown', 'touch')
    pointer('cab0', 'click')
  } else if (level === 2) outsideClick('connect')
  else $('cab2').click()
  await wait(() => $('terminal').hasAttribute('open'))
  if (level === 0) assert.notEqual(document.activeElement, $('cmd'))
  if (level === 1) assert.equal(document.activeElement, $('cmd'))
  const center = [74, 180, 286, 286][level]
  if (motion) {
    assert.deepEqual(
      cabinetMoves.map(([id]) => id),
      [level === 0 ? 'crt-output' : 'room', 'terminal', 'handheld'],
    )
    assert.equal(cabinetMoves[0][1][1].transformOrigin, (100 * center) / 360 + '% 46%')
    assert.ok(cabinetMoves[2][2].delay > cabinetMoves[1][2].delay)
  } else assert.deepEqual(cabinetMoves, [])
  cabinetMoves.length = 0
  assert.match($('log').textContent, /read (active|retired|rules|sealed)/)
  const price = [25, 50, 75, 100][level]
  assert.ok($('terminal').contains($('lever')))
  if (level === 0) {
    if (motion) assert.deepEqual(floorLabels, ['LUCKY 7'])
    if (motion) assert.ok([0, 20, 40].every((x) => walkFrames.has(x + ',32')))
    const lever = $('lever')
    lever.setPointerCapture = () => {}
    pointer('lever', 'pointerdown', 'mouse', 15)
    pointer('lever', 'pointermove', 'mouse', 55)
    assert.equal($('arm').style.transform, '')
    mouseClick('lever')
    mouseClick('back')
    assert.ok($('terminal').hasAttribute('open'))
    assert.equal($('send').disabled, false)
    pointer('lever', 'pointerdown', 'touch', 15)
    pointer('lever', 'pointermove', 'touch', 55)
    assert.match($('arm').style.transform, /^translateY\([1-9]/)
    lever.dispatchEvent(new w.Event('lostpointercapture'))
    assert.equal($('arm').style.transform, '')
    assert.equal($('balance').textContent, '1,000')
    w.innerHeight = 280
    w.dispatchEvent(new w.Event('resize'))
    assert.ok($('terminal').classList.contains('typing'))
    w.innerHeight = 640
    w.dispatchEvent(new w.Event('resize'))
    assert.ok(!$('terminal').classList.contains('typing'))
  }
  assert.ok($('handheld').contains($('cmd')))
  assert.equal($('lever').getAttribute('aria-label'), 'Spin for ' + price + ' credits')
  if (level === 1) {
    await send('spin')
  } else {
    if (level === 0) pointer('lever', 'click', 'touch')
    else $('lever').click()
    $('lever').click()
    await wait(() => !$('send').disabled)
  }
  const multiplier = [2, 4, 8, 0][level]
  const expected = multiplier ? 'Net +' + price * (multiplier - 1) : '−' + price
  assert.ok($('log').lastElementChild.textContent.endsWith(expected))
  assert.equal($('payout').hidden, true)
  const symbol = ['cherry', 'bell', 'bar'][level]
  assert.equal($('reels').getAttribute('aria-label'), symbol ? Array(3).fill(symbol).join(', ') : '7, 7, bar')
  const payline = () =>
    Array.from($('reels').children, (reel) => reel.querySelector('img:last-child').getAttribute('src'))
  assert.equal($('reels').classList.contains('roll'), motion)
  if (motion) {
    const strips = Array.from($('reels').children, (reel) => reel.querySelectorAll('img'))
    assert.deepEqual(
      strips.map((strip) => strip.length),
      [13, 16, 19],
    )
    assert.deepEqual(
      strips.map((strip) => strip[0].getAttribute('src')),
      ['/art/7.png', '/art/7.png', '/art/cherry.png'],
    )
    assert.ok($('lever').disabled)
  }
  const path = ['/art/cherry.png', '/art/bell.png', '/art/bar1.png'][level]
  assert.deepEqual(payline(), path ? Array(3).fill(path) : ['/art/7.png', '/art/7.png', '/art/bar1.png'])
  await wait(() => !$('lever').disabled)
  assert.equal($('reels').classList.contains('roll'), false)
  assert.equal(lampPhases.size > 1, motion)
  const solution = await solve(level, send)
  if (level === 0) {
    $('cmd').value = solution
    await loseReply(() => $('shell').dispatchEvent(new w.Event('submit', { cancelable: true })))
    $('retry').click()
  } else await send(solution)
  await wait(() => !$('payout').hidden)
  assert.equal($('reels').getAttribute('aria-label'), '7, 7, 7')
  assert.deepEqual(payline(), Array(3).fill('/art/7.png'))
  assert.ok($('lever').disabled)
  $('back').click()
  if (motion && level < 3) {
    assert.equal(cabinetMoves[0][2].direction, 'reverse')
    assert.equal(cabinetMoves[0][1][1].transformOrigin, (100 * center) / 360 + '% 46%')
  } else assert.deepEqual(cabinetMoves, [])
  cabinetMoves.length = 0
  if (motion && level === 0) {
    const overlay = $('room').nextElementSibling
    overlay.dispatchEvent(new w.Event('webglcontextlost'))
    assert.ok(!overlay.isConnected && !$('floor').classList.contains('crt-on'))
  }
  assert.equal(keyPrompt, level === 2)
  assert.deepEqual(floorLabels, [level === 2 ? 'VAULT II' : 'CLEARED'])
  if (level !== 2) assert.ok($('cab' + Math.min(level, 2)).disabled)
}
await wait(() => $('board').hasAttribute('open'))
assert.match($('balance').textContent, /11,600/)
const state = await (await fetch('/api/state')).json()
assert.deepEqual(state.player.tokens, [0, 1, 2, 3])
$('board').close()
assert.equal($('reset').hidden, false)
outsideClick('reset')
assert.ok($('resetDialog').hasAttribute('open'))
outsideClick('cancelReset')
$('confirmReset').click()
await wait(() => !$('resetDialog').hasAttribute('open'))
assert.equal($('balance').textContent, '11,600')
assert.equal((await (await fetch('/api/state')).json()).player.balance, 11600)
outsideClick('reset')
$('confirmReset').click()
await wait(() => !$('resetDialog').hasAttribute('open'))
assert.equal($('balance').textContent, '1,000')
assert.equal($('tokens').querySelectorAll('.earned').length, 0)
assert.equal($('connect').textContent, 'Connect')
for (const id of ['cab0', 'cab1', 'cab2']) assert.equal($(id).disabled, false)
assert.deepEqual((await (await fetch('/api/state')).json()).player.tokens, [])
assert.deepEqual(
  transitions,
  motion
    ? [
        ['reset', 'normal'],
        ['retryBox', 'normal'],
        ['resetDialog', 'normal'],
        ['resetDialog', 'reverse'],
        ['resetDialog', 'normal'],
        ['resetDialog', 'reverse'],
        ['hud', 'normal'],
        ['floor', 'normal'],
      ]
    : [],
)
const encounters = new Set()
for (const floor of [0, 1, 2]) {
  if (floor) {
    $('stairs').click()
    assert.ok($('travel').open)
    $('destinations').children[floor].click()
    assert.ok(!$('travel').open)
  }
  assert.ok($('destinations').children[floor].disabled)
  for (const id of ['cab0', 'cab1', 'cab2']) assert.equal($(id).hidden, floor !== 0)
  for (const id of ['guest0', 'guest1']) {
    $(id).click()
    assert.ok($('chat').open)
    assert.ok($('role').textContent && $('line').textContent)
    encounters.add($('guestName').textContent)
    const first = $('line').textContent
    $('another').focus()
    $('another').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    assert.equal(document.activeElement, $('bye'))
    $('another').click()
    assert.notEqual($('line').textContent, first)
    $('bye').click()
  }
}
assert.equal(encounters.size, 6)
outsideClick('connect')
assert.equal($('cab0').hidden, false)
assert.equal($('balance').textContent, '1,000')
assert.ok($('fullscreen') && !$('fullscreen').hidden, 'fullscreen is available from the header')
outsideClick('fullscreen')
assert.equal(document.fullscreenElement, document.documentElement)
assert.equal($('fullscreen').getAttribute('aria-pressed'), 'true')
if (motion) {
  resizeFloor(1888, 944)
  assert.equal($('room').width, 472)
  assert.equal($('room').height, 236)
  resizeFloor(360, 540)
  assert.equal($('room').width, 320)
  assert.equal($('room').height, 480)
  resizeFloor(720, 472)
}
outsideClick('fullscreen')
assert.equal(document.fullscreenElement, null)
outsideClick('fullscreen')
await document.exitFullscreen()
assert.equal($('fullscreen').getAttribute('aria-pressed'), 'false')
assert.equal($('balance').textContent, '1,000')
// The debit committed, but the reply never reached the player.
$('cab0').click()
await wait(() => $('terminal').open)
await loseReply(() => $('lever').click())
$('back').click()
assert.notEqual($('balance').textContent, '1,000', 'unconfirmed wallet shown as current')
assert.match($('tip').textContent, /Lucky 7/i)
assert.ok($('cab1').disabled)
outsideClick('connect')
await wait(() => $('terminal').open)
assert.equal($('retryBox').hidden, false)
assert.ok($('lever').disabled && $('cmd').disabled)
assert.equal($('tools').firstElementChild.disabled, true)
$('lever').click()
throttle = true
$('retry').click()
await wait(() => !$('back').disabled)
assert.equal($('retryBox').hidden, false)
assert.equal($('lever').disabled, true)
$('retry').click()
await wait(() => !$('send').disabled)
assert.equal(stalledId, null)
assert.equal($('tools').firstElementChild.disabled, false)
assert.equal(document.activeElement.id, 'cmd', 'keyboard can continue after Retry')
assert.equal($('balance').textContent, '975')
assert.equal((await (await fetch('/api/state')).json()).player.balance, 975)
assert.equal($('cab1').disabled, false)
await wait(() => !$('lever').disabled)
await send('spin')
assert.equal($('balance').textContent, '950')
await loseReply(() => {
  $('cmd').value = 'splice ZZZZZZ'
  $('shell').dispatchEvent(new w.Event('submit', { cancelable: true }))
})
$('back').click()
stalledId = null
outsideClick('reset')
$('confirmReset').click()
await wait(() => !$('resetDialog').open)
$('cab1').click()
await wait(() => $('terminal').open)
assert.equal($('retryBox').hidden, true)
await send('spin')
assert.equal($('balance').textContent, '950')
console.log(
  'Passed practice playthrough, keyboard interaction, four tokens, standings and saved state in jsdom',
)
w.close()
process.exit(0)
