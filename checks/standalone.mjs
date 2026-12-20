import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { solve } from './solve.mjs'
const { JSDOM } = createRequire(import.meta.url)('jsdom')
const html = await readFile('house-of-flags.html', 'utf8')
assert.ok(!html.includes('/art/'))
assert.match(html, /gl_FragColor/)
function boot(save, motion, touch = false) {
  return new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    beforeParse(w) {
      if (!w.crypto) w.crypto = crypto
      w.Math.random = () => 0.99
      Object.defineProperty(w.navigator, 'maxTouchPoints', { value: touch ? 5 : 0 })
      w.matchMedia = (query) => ({ matches: query.includes('reduced-motion') || touch })
      w.requestAnimationFrame = (frame) => (w.nextFrame = frame)
      w.HTMLImageElement.prototype.decode = async function () {
        assert.match(this.src, /^data:image\/png;base64,iVBOR/)
      }
      w.HTMLCanvasElement.prototype.getContext = () => ({
        drawImage() {},
        translate() {},
        fillText(text) {
          if (text === 'HOUSE OF FLAGS') w.promptKey = null
          if (text === 'A' || text === 'E') w.promptKey = text
        },
        fillRect() {},
        save() {},
        beginPath() {},
        rect() {},
        clip() {},
        restore() {},
      })
      w.HTMLElement.prototype.showModal = function () {
        this.setAttribute('open', '')
      }
      w.HTMLElement.prototype.close = function () {
        this.removeAttribute('open')
        this.dispatchEvent(new w.Event('close'))
      }
      if (motion) w.localStorage.setItem('hof-motion', motion)
      if (save) w.localStorage.setItem('hof-practice', save)
    },
  }).window
}
const pause = () => new Promise((r) => setTimeout(r, 20))
let w = boot()
const $ = (id) => w.document.getElementById(id)
await pause()
$('practice').click()
await pause()
assert.equal($('fullscreen').hidden, true)
assert.equal($('pad').hidden, true)
$('cab0').click()
assert.equal($('keyboard').hidden, true)
async function send(command) {
  $('cmd').value = command
  $('shell').dispatchEvent(new w.Event('submit', { cancelable: true }))
  await pause()
  return $('log').lastElementChild.textContent
}
$('lever').dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 1, cancelable: true }))
await pause()
assert.equal($('balance').textContent, '1,000')
$('lever').click()
await pause()
assert.equal($('balance').textContent, '975')
assert.equal($('reels').getAttribute('aria-label'), '7, 7, bar')
w.Math.random = () => 0
await send('spin')
assert.equal($('balance').textContent, '1,000')
assert.equal($('reels').getAttribute('aria-label'), 'cherry, cherry, cherry')
assert.ok($('payout').hidden)
await send('splice ZZZZZZ')
assert.equal($('balance').textContent, '975')
await send(await solve(0, send))
const save = w.localStorage.getItem('hof-practice')
w.close()
w = boot(save)
await pause()
assert.equal($('balance').textContent, '1,975')
assert.equal($('cab0').disabled, true)
assert.equal($('cab1').disabled, false)
assert.equal($('motion').getAttribute('aria-pressed'), 'false')
$('motion').click()
const preference = w.localStorage.getItem('hof-motion')
assert.equal(preference, 'on')
w.close()
w = boot(save, preference)
await pause()
assert.equal($('motion').getAttribute('aria-pressed'), 'true')
assert.equal($('balance').textContent, '1,975')
$('reset').click()
$('confirmReset').click()
await pause()
const resetSave = w.localStorage.getItem('hof-practice')
assert.equal(w.localStorage.getItem('hof-motion'), 'on')
w.close()
w = boot(resetSave)
await pause()
assert.equal($('balance').textContent, '1,000')
assert.equal($('cab0').disabled, false)
assert.deepEqual(JSON.parse(resetSave).tokens, [])
w.close()
console.log('Standalone HTML saved a loss, jackpot and lock across reload')
w = boot(JSON.stringify({ practice: true, balance: 1000, tokens: [] }))
await pause()
w.localStorage.setItem('hof-practice', save)
$('cab1').click()
await send('echo ZZZZZZ')
assert.equal(w.localStorage.getItem('hof-practice'), save)
w.close()
assert.match(html, /data:font\/ttf;base64,/)
assert.match(html, /data:audio\/ogg;base64,/)
for (const tokens of [[2], [2, 3]]) {
  w = boot(JSON.stringify({ practice: true, balance: tokens.length === 1 ? 4000 : 8000, tokens }))
  await pause()
  assert.equal($('cab2').disabled, tokens.includes(3))
  assert.equal(
    /Vault II is open/i.test($('tip').textContent),
    !tokens.includes(3),
    'Vault hint after ' + tokens,
  )
  w.close()
}

w = boot(null, null, true)
await pause()
$('practice').click()
await pause()
assert.ok($('pad') && !$('pad').hidden)
assert.ok($('action').disabled)
assert.doesNotMatch($('tip').textContent, /WASD|press E/i)
function press(type, direction = 'arrowup') {
  const button = $('pad').querySelector('[data-dir="' + direction + '"]')
  button.setPointerCapture = () => {}
  const event = new w.MouseEvent(type, { bubbles: true, cancelable: true })
  Object.defineProperties(event, { pointerType: { value: 'touch' }, pointerId: { value: 1 } })
  button.dispatchEvent(event)
}
press('pointerdown', 'arrowright')
for (let i = 1; i <= 8; i++) w.nextFrame(i * 64)
press('pointerup', 'arrowright')
assert.match($('action').getAttribute('aria-label'), /Talk to/)
$('action').click()
assert.ok($('chat').open)
$('bye').click()
$('stairs').click()
$('destinations').children[2].click()
assert.equal($('cab0').hidden, true)
$('stairs').click()
$('destinations').children[0].click()
press('pointerdown')
w.nextFrame(576)
w.nextFrame(640)
press('pointercancel')
assert.equal(w.promptKey, 'A')
assert.equal($('action').disabled, false)
press('pointerdown', 'arrowdown')
w.nextFrame(704)
w.nextFrame(768)
press('pointerup', 'arrowdown')
assert.equal(w.promptKey, null)
assert.equal($('action').disabled, true)
press('pointerdown')
w.nextFrame(832)
press('pointerup')
assert.equal($('action').disabled, false)
$('action').click()
assert.equal($('name').textContent, 'Double Down')
$('back').click()
$('cab0').click()
assert.equal($('cmd').inputMode, 'none')
assert.equal($('keyboard').hidden, false)
function typeKeys(sequence) {
  for (const key of sequence) {
    const button = [...$('keyboard').querySelectorAll('button')].find((b) => b.dataset.key === key)
    assert.ok(button, key)
    button.click()
  }
}
typeKeys('splice zzzzz8⌫z')
$('cmd').setSelectionRange(7, 8)
typeKeys('z')
assert.equal($('cmd').value.toLowerCase(), 'splice zzzzzz')
$('send').click()
await pause()
assert.equal($('balance').textContent, '975')
const solution = await solve(0, send)
typeKeys(solution.toLowerCase())
$('send').click()
await pause()
assert.equal($('payout').hidden, false)
assert.equal($('keyboard').hidden, true)
w.close()
console.log('Touch hackpad submitted a miss and a jackpot')
