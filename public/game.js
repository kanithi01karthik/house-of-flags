import { approachY, cameraTop, route, draw, drawCabinet, floors, landmarks, layout, move, nearbyCabinet, payline, strip } from './art.js'
import { dialogue, inviteGuests } from './guests.js'
import { attachCRT } from './crt.js'
import { cue, toggleSound } from './audio.js'

const $ = (id) => document.getElementById(id)
const money = (n) => n.toLocaleString('en-US')
const symbol = { Hearts: '♥', Spades: '♠', Clubs: '♣', Diamonds: '♦' }
const terminal = $('terminal'),
  canvas = $('room'),
  ctx = canvas.getContext('2d')
const actor = { x: 180, y: 202, row: 0, pose: 1, distance: 0 },
  held = new Set()
const face = $('face').getContext('2d')
const touch = window.navigator.maxTouchPoints > 0
document.documentElement.classList.toggle('touch', touch)
$('pad').hidden = $('action').hidden = !touch
let room = layout(canvas.width, canvas.height)
let floorCRT
const cabinetCRT = attachCRT($('face'))
let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
try {
  const preference = localStorage.getItem('hof-motion')
  if (preference !== null) reduced = preference === 'off'
} catch {}
// Some browsers send touch taps as ordinary clicks. Remember the initiating pointer
// and keep zero-detail activation from the keyboard and assistive tools.
let directPointer = false
function blockMouse(event) {
  if (event.type === 'pointerdown')
    directPointer = event.pointerType === 'touch' || event.pointerType === 'pen'
  if (!event.target.closest('#floor, #terminal')) return
  if (event.pointerType) {
    if (event.pointerType !== 'mouse') return
  } else if (
    directPointer ||
    event.sourceCapabilities?.firesTouchEvents ||
    (event.type === 'click' && !event.detail)
  ) {
    return
  }
  event.preventDefault()
  event.stopImmediatePropagation()
}
for (const type of ['pointerdown', 'mousedown', 'click', 'auxclick'])
  document.addEventListener(type, blockMouse, true)

function showMotion() {
  document.documentElement.classList.toggle('motion-on', !reduced)
  $('motion').textContent = reduced ? 'Motion off' : 'Motion on'
  $('motion').setAttribute('aria-pressed', String(!reduced))
}
showMotion()
$('motion').onclick = () => {
  reduced = !reduced
  showMotion()
  try {
    localStorage.setItem('hof-motion', reduced ? 'off' : 'on')
  } catch {}
  if (reduced) paintCabinet(0)
}
let marker,
  player,
  levels,
  clientId,
  nonce,
  current,
  target,
  frame = 0,
  waiting = false,
  pending
const cabinets = room.centers.map((_, i) => $('cab' + i))
const activeLevel = (i) => (i === 2 && player?.tokens.includes(2) ? 3 : i)
const modalOpen = () => document.querySelector('dialog[open]')
function element(tag, text, cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  return el
}
async function api(route, data) {
  if (typeof practiceAPI !== 'undefined') return practiceAPI(route, data)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  let response, result
  try {
    response = await fetch('/api/' + route, {
      signal: controller.signal,
      ...(data
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data, marker }),
          }
        : {}),
    })
    result = await response.json()
  } finally {
    clearTimeout(timeout)
  }
  if (response.status === 401 && marker) window.location.reload()
  if (result.marker) marker = result.marker
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status })
  return result
}
function resizeRoom({ width, height }) {
  if (!width || !height) return
  const next = layout(width, height)
  const near = floorIndex ? -1 : nearbyCabinet(actor, room)
  actor.x = near < 0 ? actor.x * next.width / room.width : next.centers[near] + actor.x - room.centers[near]
  room = next
  move(actor, 0, 0, true, room, floorIndex)
  canvas.width = room.width
  canvas.height = room.height
  paint()
}
const visitors = inviteGuests()
const landmarksUI = [$('stairs'), $('guest0'), $('guest1'), $('lowerStairs')]
let floorIndex = 0
let nearbySpot = -1
let speaker

function talk() {
  const words = dialogue(speaker).split(' ')
  $('line').replaceChildren(...words.map((word, i) => {
    const part = element('span', (i ? ' ' : '') + word)
    part.style.animationDelay = i * 44 + 'ms'
    return part
  }))
  cue('click')
}
$('another').onclick = talk
for (const panel of document.querySelectorAll('.conversation')) {
  panel.onkeydown = (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const choices = [...panel.querySelectorAll('button:enabled')]
    const index = choices.indexOf(document.activeElement)
    choices[(index + step + choices.length) % choices.length].focus()
  }
}
landmarksUI.forEach((button, i) => {
  button.onclick = () => {
    if (modalOpen() || button.hidden) return
    held.clear()
    target = null
    if (i === 0 || i === 3) {
      $('travel').showModal()
      return
    }
    speaker = visitors[floorIndex * 2 + i - 1]
    $('guestName').textContent = speaker.name
    $('role').textContent = speaker.role
    $('portrait').style.backgroundImage = 'url("' + $(speaker.sprite).src + '")'
    $('chat').showModal()
    talk()
  }
})

function arrive(index) {
  held.clear()
  target = null
  floorIndex = index
  Object.assign(actor, { x: room.centers[1], y: 202, row: 0, pose: 1, distance: 0, labels: undefined })
}
function changeFloor(index) {
  arrive(index)
  update()
  slideFade('floor')
  cue('open')
}
floors.forEach((name, i) => {
  const button = element('button', (i + 1) + 'F · ' + name)
  button.onclick = () => {
    $('travel').close()
    changeFloor(i)
  }
  $('destinations').append(button)
})

function paint() {
  const guests = visitors.slice(floorIndex * 2, floorIndex * 2 + 2)
  const spots = $('stairs').hidden ? [] : landmarks(room, floorIndex, reduced ? 0 : frame)
  const cabinet = floorIndex ? -1 : nearbyCabinet(actor, room)
  const top = cameraTop(room, actor)
  function position(button, x, y, width, height) {
    button.style.left = (100 * x / room.width) + '%'
    button.style.top = (100 * (top + y) / room.height) + '%'
    button.style.width = (100 * width / room.width) + '%'
    button.style.height = (100 * height / room.height) + '%'
    button.style.visibility = top + y >= room.height || top + y + height <= 0 ? 'hidden' : ''
  }
  cabinets.forEach((button, i) => position(button, room.centers[i], 61, 68, 94))
  nearbySpot = -1
  let nearest = 22
  spots.forEach(({ x, y }, i) => {
    const distance = Math.hypot(actor.x - (i ? x : room.width - 42), actor.y - y)
    if (distance <= nearest) {
      nearbySpot = i
      nearest = distance
    }
    const stairs = i === 0 || i === 3
    position(landmarksUI[i], x, y - (stairs ? 56 : 48), 38, stairs ? 65 : 50)
  })
  draw(ctx, actor, player?.tokens || [], frame, room, pending && Math.min(pending.level, 2), touch ? 'A' : 'E', {
    floor: floorIndex, guests, spots, nearbySpot,
  })
  if (touch && player) {
    const action = $('action')
    action.disabled = nearbySpot < 0 && player.tokens.length !== 4 && (cabinet < 0 || cabinets[cabinet].disabled)
    const label = player.tokens.length === 4 ? 'View results' : 'Use nearby machine'
    action.setAttribute('aria-label', landmarksUI[nearbySpot]?.textContent ?? label)
  }
  floorCRT?.()
}
function paintCabinet(t, arm) {
  drawCabinet(face, t, arm)
  cabinetCRT?.()
}
function update() {
  const active = player && (player.practice || player.alias)
  $('entry').hidden = !!active
  $('hud').hidden = $('controls').hidden = !active
  $('leave').hidden = !player
  const floorName = (floorIndex + 1) + 'F · ' + floors[floorIndex]
  canvas.setAttribute('aria-label', floorName + (floorIndex ? ' · Two guests and stairs' : ' · Three casino machines'))
  landmarksUI.forEach((button, i) => {
    button.hidden = !active
    button.textContent = i === 0 || i === 3 ? 'Stairs · ' + floorName : 'Talk to ' + visitors[floorIndex * 2 + i - 1].name
  })
  Array.from($('destinations').children).forEach((button, i) => button.disabled = i === floorIndex)
  const showReset = $('reset').hidden && player?.practice
  $('reset').hidden = !player?.practice
  if (showReset) slideFade('reset')
  cabinets.forEach((button, i) => {
    const level = activeLevel(i)
    button.hidden = !!floorIndex
    button.disabled = !active || !!floorIndex || player.tokens.includes(level) || (!!pending && pending.level !== level)
  })
  if (active) {
    const balance = pending ? '…' : money(player.balance)
    $('balance').textContent = balance
    $('wallet').textContent = '◆ ' + balance
    $('identity').textContent = player.practice
      ? 'PRACTICE · UNRANKED'
      : symbol[player.faction] + ' ' + player.faction + ' / ' + player.alias
    $('tokens').replaceChildren(
      ...levels.map((level, i) => {
        const owned = player.tokens.includes(i)
        const token = element('span', owned ? ['✦', '◈', '♛', '★'][i] : '·', owned ? 'earned' : '')
        token.setAttribute('aria-label', level.token + (owned ? ' collected' : ' missing'))
        return token
      }),
    )
    $('connect').textContent = player.tokens.length === 4 ? 'Results' : 'Connect'
    const tip = $('tip')
    if (floorIndex) {
      $('connect').textContent = 'Back to 1F'
      tip.textContent = floorName + (touch ? ' · Tap guests or stairs.' : ' · Press E near a guest or the stairs.')
    } else if (pending) tip.textContent = 'Save unconfirmed. Connect to ' + levels[pending.level].name + ' to retry.'
    else if (player.tokens.length === 4) tip.textContent = 'All four tokens collected.'
    else if (touch && player.tokens.includes(2) && !player.tokens.includes(3))
      tip.textContent = 'Vault II is open. Walk up and tap A.'
    else if (touch) tip.textContent = 'Use the pad. A to interact. Go down to the lobby.'
    else if (player.tokens.includes(2) && !player.tokens.includes(3))
      tip.textContent = 'Vault II is open. Approach and press E, or tap the Vault.'
    else
      tip.textContent = 'WASD or arrows · E to interact · Walk down to the lobby.'
  }
  paint()
}
function setPlayer(result) {
  player = result.player
  update()
  if (player && !player.practice && !player.alias) {
    $('signin').hidden = true
    $('profile').hidden = false
    if (!$('account').open) $('account').showModal()
  } else if ($('account').open) $('account').close()
}
async function start() {
  const [state] = await Promise.all([
    api('state'),
    ...Array.from($('sprites').children, (img) => img.decode()),
  ])
  paintCabinet(0, $('arm').getContext('2d'))
  document.fonts?.load('22px KenPixel').then(paint)
  ;({ levels, clientId, nonce } = state)
  for (const faction of state.factions) {
    const label = element('label', ' ' + symbol[faction] + ' ' + faction)
    const option = document.createElement('input')
    option.type = 'radio'
    option.name = 'faction'
    option.value = faction
    option.required = true
    label.prepend(option)
    $('suits').append(label)
  }
  const floor = $('floor')
  if (window.ResizeObserver) new window.ResizeObserver(([entry]) => resizeRoom(entry.contentRect)).observe(floor)
  else {
    const fitRoom = () => resizeRoom(floor.getBoundingClientRect())
    window.addEventListener('resize', fitRoom)
    fitRoom()
  }
  floorCRT = attachCRT(canvas)
  setPlayer(state)
  $('practice').disabled = false
  $('ranked').disabled = false
}
$('practice').onclick = async () => {
  $('practice').disabled = true
  try {
    setPlayer(await api('practice', {}))
    cue('open')
  } catch (error) {
    $('status').textContent = error.message
    $('practice').disabled = false
  }
}
$('ranked').onclick = () => {
  $('account').showModal()
  if (player) return
  if (!clientId) {
    $('authNote').textContent =
      'Google sign-in is not configured on this host. Play practice to explore all four challenges.'
    return
  }
  if ($('google').childElementCount) return
  const script = document.createElement('script')
  script.src = 'https://accounts.google.com/gsi/client'
  $('authNote').textContent = 'Loading Google sign-in…'
  script.onerror = () => {
    $('authNote').textContent = 'Sign-in unavailable. Open the game in your usual browser or play practice.'
  }
  script.onload = () => {
    $('authNote').textContent = ''
    window.google.accounts.id.initialize({
      client_id: clientId,
      nonce,
      callback: async ({ credential }) => {
        try {
          setPlayer(await api('login', { credential }))
        } catch (error) {
          $('authError').textContent = error.message + ' Reload to retry.'
        }
      },
    })
    window.google.accounts.id.renderButton($('google'), { type: 'standard', theme: 'outline', size: 'large' })
  }
  document.head.append(script)
}
$('profile').onsubmit = async (event) => {
  event.preventDefault()
  try {
    setPlayer(
      await api('profile', {
        alias: $('alias').value.trim(),
        faction: new FormData(event.target).get('faction'),
      }),
    )
  } catch (error) {
    $('authError').textContent = error.message
  }
}
const resetDialog = $('resetDialog')
function slideFade(id, direction = 'normal') {
  if (reduced) return
  return $(id)
    .animate?.(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 160, easing: 'ease-out', direction },
    )
    ?.finished.catch(() => {})
}
$('reset').onclick = () => {
  if (!player?.practice || modalOpen()) return
  held.clear()
  target = null
  $('resetError').textContent = ''
  resetDialog.showModal()
  slideFade('resetDialog')
}
resetDialog.oncancel = (event) => {
  event.preventDefault()
  $('cancelReset').click()
}
$('cancelReset').onclick = () => finishReset(false)
$('confirmReset').onclick = () => finishReset(true)
async function finishReset(confirmed) {
  $('confirmReset').disabled = $('cancelReset').disabled = true
  try {
    if (confirmed) {
      $('confirmReset').textContent = 'Resetting…'
      const result = await api('reset', {})
      pending = null
      if (floorIndex) arrive(0)
      setPlayer(result)
    }
    await slideFade('resetDialog', 'reverse')
    resetDialog.close()
    if (!confirmed) return
    slideFade('hud')
    slideFade('floor')
    $('tip').textContent = 'Practice reset. All three machines are ready.'
    cue('open')
  } catch (error) {
    $('resetError').textContent = error.message
    slideFade('resetError')
  } finally {
    $('confirmReset').textContent = 'Reset practice'
    $('confirmReset').disabled = $('cancelReset').disabled = false
  }
}
$('leave').onclick = () => {
  $('exitNote').textContent = player.practice
    ? 'Leaving ends this practice save.'
    : 'Your progress is saved to your Google account.'
  $('exit').showModal()
}
$('logout').onclick = async () => {
  try {
    await api('logout', {})
    window.location.reload()
  } catch (error) {
    $('exitNote').textContent = error.message
  }
}
const fullscreen = $('fullscreen')
fullscreen.hidden = !document.fullscreenEnabled
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
    $('status').textContent = ''
  } catch {
    $('status').textContent = 'Fullscreen unavailable. You can keep playing here.'
  }
}
document.addEventListener('fullscreenchange', () => {
  fullscreen.setAttribute('aria-pressed', String(!!document.fullscreenElement))
  slideFade('floor')
})
$('sound').onclick = () => {
  try {
    const on = toggleSound()
    $('sound').textContent = on ? '♪ On' : '♪ Off'
    $('sound').setAttribute('aria-pressed', String(on))
  } catch {
    $('sound').textContent = 'Muted'
  }
}
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
async function board() {
  const complete = player?.tokens.length === 4
  $('boardTitle').textContent = complete ? 'All four tokens collected!' : 'Leaderboards'
  $('boardInfo').textContent = player?.practice
    ? 'Practice scores are unranked.'
    : 'Faction scores exclude starting credits.'
  $('teams').replaceChildren()
  $('players').textContent = 'Loading…'
  $('board').showModal()
  try {
    const data = await api('board')
    function row(rank, label, amount, me) {
      const el = element('div', '#' + rank + '  ' + label, me ? 'row me' : 'row')
      el.append(element('b', money(amount)))
      return el
    }
    $('teams').replaceChildren(
      ...data.factions.map((f) =>
        row(f.rank, symbol[f.name] + ' ' + f.name + ' (' + f.count + ')', f.net, player?.faction === f.name),
      ),
    )
    $('players').replaceChildren(
      ...data.players.map((p) =>
        row(p.rank, symbol[p.faction] + ' ' + p.alias, p.balance, player?.alias === p.alias),
      ),
    )
    if (!data.players.length) $('players').textContent = 'No ranked players yet.'
  } catch (error) {
    $('players').textContent = error.message
  }
}
$('scores').onclick = board

function log(text, cls) {
  const output = $('log')
  const row = element('div', text, cls)
  output.append(row)
  output.scrollTop = output.scrollHeight - row.offsetHeight - 12
}
let rollTimer
let visibleLine = payline
function displayReels(symbols, animate) {
  clearTimeout(rollTimer)
  rollTimer = null
  const reels = $('reels')
  reels.classList.remove('roll')
  reels.setAttribute('aria-label', symbols.join(', '))
  const line = symbols.map((s) => s === '7' ? 'seven' : s === 'bell' ? 'bellSymbol' : s)
  const rolling = animate && !reduced
  for (const [index, reel] of Array.from(reels.children).entries()) {
    const track = document.createElement('b')
    const steps = rolling ? 12 + index * 3 : 0
    const final = line[index]
    for (let j = 0; j <= steps; j++) {
      const id = j === steps ? final : j === 0 ? visibleLine[index] : strip[(j + index) % strip.length]
      const img = $(id).cloneNode()
      img.removeAttribute('id')
      track.append(img)
    }
    track.style.setProperty('--stop', -100 * steps + '%')
    track.style.setProperty('--duration', 920 + index * 260 + 'ms')
    reel.replaceChildren(track)
  }
  visibleLine = line
  if (!rolling) return
  void reels.offsetWidth
  reels.classList.add('roll')
  rollTimer = setTimeout(() => {
    rollTimer = null
    reels.classList.remove('roll')
    if ($('payout').hidden && !waiting && !pending) $('lever').disabled = false
  }, 1620)
}
// Pointer capture keeps a pull on the button. Only the native click spends credits.
const lever = $('lever')
lever.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.isPrimary === false || lever.disabled) return
  const start = event.clientY
  const height = Math.max(44, lever.offsetHeight)
  lever.setPointerCapture(event.pointerId)
  const pull = (moveEvent) => {
    if (moveEvent.pointerId !== event.pointerId) return
    const travel = Math.max(0, Math.min(68, (100 * (moveEvent.clientY - start)) / height))
    $('arm').style.transform = 'translateY(' + travel + '%)'
  }
  lever.addEventListener('pointermove', pull)
  lever.addEventListener(
    'lostpointercapture',
    () => {
      lever.removeEventListener('pointermove', pull)
      $('arm').style.transform = ''
    },
    { once: true },
  )
})
lever.onclick = () => submit('spin')
function zoomFloor(returning) {
  if (reduced) return
  const view = $('floor').querySelector('.crt-output') || canvas
  const x = (100 * actor.x) / canvas.width
  const transformOrigin = x + '% ' + Math.round(100 * (room.top + 109) / room.height) + '%'
  view.animate?.(
    [
      { transformOrigin, transform: 'none' },
      { transformOrigin, transform: 'translateX(' + (50 - x) / 2 + '%) scale(2)' },
    ],
    { id: 'cabinet', duration: 260, easing: 'ease-in', direction: returning ? 'reverse' : 'normal' },
  )
}
const keyboard = $('keyboard')
const commandInput = $('cmd')
if (touch) {
  commandInput.inputMode = 'none'
  for (const keys of ['1234567890', 'qwertyuiop', 'asdfghjkl⌫', 'zxcvbnm ']) {
    const row = element('div')
    for (const key of keys) {
      const button = element('button', key === ' ' ? 'Space' : key.toUpperCase())
      button.dataset.key = key
      if (key === '⌫') button.setAttribute('aria-label', 'Backspace')
      row.append(button)
    }
    keyboard.append(row)
  }
  keyboard.addEventListener('pointerdown', (event) => event.preventDefault())
  keyboard.onclick = (event) => {
    const key = event.target.dataset.key
    if (!key || commandInput.disabled || waiting) return
    const { selectionStart: start, selectionEnd: end, value, maxLength } = commandInput
    if (key === '⌫') commandInput.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end')
    else if (value.length - (end - start) < maxLength) commandInput.setRangeText(key, start, end, 'end')
    commandInput.focus({ preventScroll: true })
  }
}
function prepareMachine(level) {
  $('name').textContent = level.name
  $('level').textContent = 'LINK 0' + (current + 1) + ' / ' + level.token.toUpperCase()
  $('goal').textContent = level.goal
  $('cost').textContent = 'Spin / miss −' + level.cost
  $('prize').textContent = '777 +' + money(level.jackpot)
  $('lever').setAttribute('aria-label', 'Spin for ' + level.cost + ' credits')
  $('lever').disabled = false
  displayReels(['7', '7', 'cherry'], false)
  $('log').replaceChildren()
  log(
    level.odds + '\nUse read ' +
      level.files[0] +
      ' and read ' +
      level.files[1] +
      ', then type ' +
      level.verb +
      ' <six letters together>. Solve for 777.',
  )
  $('cmd').value = ''
  $('cmd').placeholder = level.verb + ' <six letters>'
  $('tools').replaceChildren()
  for (const cmd of [...level.files.map((f) => 'read ' + f), 'hint']) {
    const button = element('button', cmd)
    button.onclick = () => submit(cmd)
    $('tools').append(button)
  }
  $('retryBox').hidden = $('payout').hidden = true
  for (const id of ['goal', 'log', 'tools', 'shell']) $(id).hidden = false
  $('send').disabled = false
  $('cmd').disabled = false
  keyboard.hidden = !touch
}
function openMachine(i) {
  if (cabinets[i].disabled || modalOpen()) return
  held.clear()
  target = null
  current = activeLevel(i)
  if (!pending) prepareMachine(levels[current])
  terminal.showModal()
  fit()
  if (!reduced) {
    zoomFloor(false)
    terminal.animate?.(
      [
        { opacity: 0, transform: 'scale(0.88)', pointerEvents: 'none' },
        { opacity: 1, transform: 'none', pointerEvents: 'auto' },
      ],
      { id: 'cabinet', delay: 90, duration: 170, easing: 'ease-out', fill: 'backwards' },
    )
    $('handheld').animate?.([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
      id: 'cabinet',
      delay: 185,
      duration: 250,
      easing: 'cubic-bezier(.2,.82,.32,1.04)',
      fill: 'backwards',
    })
  }
  if (!directPointer) $(pending ? 'retry' : 'cmd').focus({ preventScroll: true })
  cue('open')
}
function fit() {
  const view = window.visualViewport
  const h = view?.height || window.innerHeight
  terminal.style.setProperty('--visible', Math.floor(h) + 'px')
  terminal.style.setProperty('--offset', (view?.offsetTop || 0) + 'px')
  terminal.classList.toggle('short', h < 540)
  terminal.classList.toggle('typing', h < 315 || h < window.innerHeight * 0.76)
}
window.visualViewport?.addEventListener('resize', fit)
window.visualViewport?.addEventListener('scroll', fit)
window.addEventListener('resize', fit)
async function submit(command, retry = false) {
  if (
    waiting ||
    (rollTimer && command.trim().toLowerCase() === 'spin') ||
    !command.trim() ||
    (!retry && pending) ||
    !$('payout').hidden
  )
    return
  waiting = true
  $('lever').disabled = $('send').disabled = $('back').disabled = true
  $('retryBox').hidden = true
  if (!retry) {
    const bytes = crypto.getRandomValues(new Uint8Array(18))
    pending = {
      level: current,
      command,
      id: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''),
    }
    log('> ' + command, 'echo')
    $('cmd').value = ''
  }
  try {
    const result = await api('play', pending)
    pending = null
    setPlayer(result)
    const loss = result.delta < 0
    log(result.text + (loss ? '  −' + Math.abs(result.delta) : ''), loss ? 'loss' : result.payout ? 'prize' : '')
    if (result.win) displayReels(['7', '7', '7'], true)
    else if (result.spin) displayReels(result.symbols || ['7', '7', 'cherry'], true)
    cue(result.win ? 'win' : result.miss ? 'miss' : result.payout ? 'open' : result.spin ? 'spin' : 'click')
    if (result.win) {
      for (const id of ['goal', 'log', 'tools', 'shell']) $(id).hidden = true
      $('payout').hidden = false
      $('won').textContent = '+' + money(result.delta) + ' credits'
      $('stamp').textContent = levels[current].token + ' token collected'
      $('reason').textContent = result.text + (current === 2 ? ' Vault II is now open.' : '')
      $('collect').textContent = player.tokens.length === 4 ? 'See results' : 'Back to floor'
      $('collect').focus()
    }
  } catch (error) {
    if (error.status && error.status < 500 && !(retry && error.status === 429)) {
      pending = null
      log(error.message, 'loss')
      if (error.status === 409) setPlayer(await api('state'))
      else if (retry) update()
    } else {
      update()
      $('problem').textContent =
        error.status === 429 ? error.message : 'Save unconfirmed. Retry this command.'
      $('retryBox').hidden = false
      slideFade('retryBox')
      $('retry').focus({ preventScroll: true })
    }
  } finally {
    waiting = false
    $('back').disabled = false
    $('lever').disabled = !!pending || !!rollTimer || !$('payout').hidden
    $('send').disabled = !!pending
    $('cmd').disabled = !!pending
    keyboard.hidden = !touch || !!pending || !$('payout').hidden
    for (const button of $('tools').children) button.disabled = !!pending
    if (retry && !pending && !directPointer && $('payout').hidden) $('cmd').focus({ preventScroll: true })
  }
}
$('shell').onsubmit = (event) => {
  event.preventDefault()
  submit($('cmd').value.trim())
}
$('retry').onclick = () => submit(pending.command, true)
$('collect').onclick = $('back').onclick = () => terminal.close()
terminal.oncancel = (e) => {
  if (waiting) e.preventDefault()
}
terminal.onclose = () => {
  if (pending) slideFade('controls')
  clearTimeout(rollTimer)
  rollTimer = null
  actor.row = 0
  paint()
  if (player.tokens.length === 4) board()
  else zoomFloor(true)
}

function approach(i) {
  if (cabinets[i].disabled) return
  target = i
  held.clear()
  if (reduced) {
    actor.x = room.centers[i]
    actor.y = approachY
    openMachine(i)
  }
}
cabinets.forEach((button, i) => (button.onclick = () => approach(i)))
$('connect').onclick = () => {
  if (floorIndex) return changeFloor(0)
  if (player.tokens.length === 4) return board()
  const nearest = [0, 1, 2]
    .filter((i) => !cabinets[i].disabled)
    .sort((a, b) => Math.abs(actor.x - room.centers[a]) - Math.abs(actor.x - room.centers[b]))[0]
  approach(nearest)
}
const dirs = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
}
function interact() {
  if (nearbySpot >= 0) return landmarksUI[nearbySpot].click()
  if (player.tokens.length === 4) return board()
  if (floorIndex) return
  const i = nearbyCabinet(actor, room)
  if (i >= 0) approach(i)
}
$('action').onclick = interact
for (const button of $('pad').children) {
  const dir = button.dataset.dir
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || modalOpen()) return
    event.preventDefault()
    button.setPointerCapture(event.pointerId)
    target = null
    held.add(dir)
    const [dx, dy] = dirs[dir]
    move(actor, dx * 4, dy * 4, reduced, room, floorIndex)
    paint()
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    button.addEventListener(type, () => held.delete(dir))
}
window.addEventListener('keydown', (e) => {
  directPointer = false
  if (modalOpen() || $('hud').hidden || e.altKey || e.ctrlKey || e.metaKey) return
  const key = e.key.toLowerCase()
  if (dirs[key]) {
    e.preventDefault()
    target = null
    held.add(key)
  } else if (!e.repeat && key === 'e') {
    e.preventDefault()
    interact()
  } else if (!e.repeat && key === 'enter' && !e.target.closest?.('button, summary, a')) {
    e.preventDefault()
    $('connect').click()
  }
})
window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => held.clear())
let last = 0
function tick(now) {
  if (now - last >= 32) {
    const step = Math.min(6, (now - last) * 0.115)
    last = now
    const inCabinet = terminal.hasAttribute('open')
    const interval = inCabinet ? (rollTimer ? 85 : 155) : 64
    const next = reduced ? 0 : 1 + Math.floor(now / interval)
    if (inCabinet && frame !== next) {
      frame = next
      paintCabinet(frame)
    }
    if (!modalOpen() && (held.size || target != null || frame !== next || actor.distance)) {
      let dx = 0,
        dy = 0
      if (target != null) {
        const [x, y] = route(room, actor, target)
        dx = x - actor.x
        dy = y - actor.y
        if (Math.hypot(dx, dy) <= step) {
          actor.x = x
          actor.y = y
          if (y === approachY) {
            actor.row = 3
            openMachine(target)
          }
          dx = dy = 0
        }
      } else
        for (const k of held) {
          dx += dirs[k][0]
          dy += dirs[k][1]
        }
      const scale = step / (Math.hypot(dx, dy) || 1)
      move(actor, dx * scale, dy * scale, reduced, room, floorIndex)
      frame = next
      paint()
    }
  }
  requestAnimationFrame(tick)
}
start()
  .then(() => requestAnimationFrame(tick))
  .catch((error) => {
    console.error(error)
    $('status').textContent = 'Could not load the casino. Reload to reconnect.'
  })
