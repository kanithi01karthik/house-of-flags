export const strip = ['cherry', 'lemon', 'grapes', 'bellSymbol', 'bar', 'seven']
export const payline = ['seven', 'seven', 'cherry']
export const floors = ['House of Flags', 'Blue Note', 'Moon Deck']

const rooms = [
  ['CASH OFFICE', 'CLOAKROOM'],
  ['GREEN ROOM', 'PIANO BAR'],
  ['SKY GARDEN', 'LOOKOUT'],
]

export function passage(room, floor) {
  return room.centers[1] + [0, -1, 1][floor] * Math.round(room.width * 0.1)
}

export function cameraTop(room, actor) {
  return room.top - Math.max(0, Math.min(room.bottom + room.top - room.height, Math.round(actor.y - 202)))
}

// Automatic approaches cross the divider via the same opening as walking players.
export function route(room, actor, target) {
  const gate = passage(room, 0)
  if (actor.y > 230) return [gate, actor.y >= 286 && Math.abs(actor.x - gate) > 2 ? actor.y : 225]
  return [room.centers[target], approachY]
}

function lowerHall(ctx, tile, text, room, floor, t) {
  const { width, bottom } = room
  const gate = passage(room, floor)
  const accent = ['#ffb14d', '#70efda', '#e7a1ff'][floor]
  ctx.fillStyle = ['#582342', '#163559', '#392449'][floor]
  ctx.fillRect(gate - 32, 222, 64, bottom - 236)
  ctx.fillStyle = accent
  for (const x of [gate - 32, gate + 31]) ctx.fillRect(x, 222, 1, bottom - 236)
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === t % 3 ? '#fff4d8' : accent
    for (let j = 0; j < 4; j++) ctx.fillRect(gate - 7 + j * 2, 226 + i * 6 + j, 15 - j * 4, 1)
  }
  for (const side of [0, 1]) {
    const left = side ? gate + 32 : 29
    const right = side ? width - 29 : gate - 32
    const x = Math.round((left + right) / 2)
    ctx.fillStyle = '#170f24'
    ctx.fillRect(left, 233, right - left, 48)
    ctx.fillStyle = accent
    ctx.fillRect(left, 235, right - left, 2)
    ctx.fillRect(left, 276, right - left, 2)
    for (let p = left + 3; p <= right - 19; p += 16) tile(736, 80, 16, 16, p, 258)
    text(rooms[floor][side], x, 252, 9, accent)
    if (floor === 0 && !side) {
      tile(736, 288, 112, 48, x - 31, 256, 62, 26)
      for (const offset of [-21, 12]) tile(624, 288, 16, 32, x + offset, 255, 11, 22)
    } else if (floor === 0) {
      for (const dx of [-23, 7]) tile(656, 288, 32, 32, x + dx, 251, 28, 28)
    } else if (floor === 1 && side) {
      ctx.fillStyle = '#683446'
      ctx.fillRect(x - 34, 258, 68, 23)
      for (let key = 0; key < 13; key++) {
        ctx.fillStyle = '#fff2c6'
        ctx.fillRect(x - 32 + 5 * key, 262, 4, 14)
        if (![2, 6].includes(key % 7)) {
          ctx.fillStyle = '#1d1734'
          ctx.fillRect(x - 29 + 5 * key, 262, 3, 8)
        }
      }
    } else if (floor === 2 && side) {
      for (let dx = -26; dx < 30; dx += 12) {
        ctx.fillStyle = '#645288'
        const h = 10 + (dx + 26) % 14
        ctx.fillRect(x + dx, 276 - h, 10, h)
        ctx.fillStyle = '#ffda8a'
        ctx.fillRect(x + dx + 4, 279 - h, 2, 3)
      }
    } else {
      for (const dx of [-24, 0, 24]) tile(608, 320, 48, 64, x + dx - 12, 251, 24, 32)
    }
    for (const edge of [left, right - 5]) {
      ctx.fillStyle = '#7e4954'
      ctx.fillRect(edge, 231, 5, 53)
      ctx.fillStyle = accent
      ctx.fillRect(edge - 1, 230, 7, 4)
      ctx.fillRect(edge - 1, 279, 7, 5)
    }
    const corner = side ? width - 33 : 1
    for (let y = 296; y < bottom - 64; y += 65) tile(608, 320, 48, 64, corner - 5, y, 42, 56)
    for (let p = left; p < right - 12; p += 16) tile(704 + p % 4 * 16, 368, 16, 16, p, bottom - 19)
  }
}

export function landmarks(room, floor, frame) {
  const { bottom, centers, width } = room
  const stairs = { x: width - 19, y: 213 }
  const gate = passage(room, floor)
  const guests = [-1, 1].map((side, i) => {
    const phase = frame ? (frame + i * 51) % 144 : 0
    const offset = Math.min(24, phase, Math.max(0, 96 - phase))
    const walking = phase && (phase < 24 || (phase > 72 && phase < 96))
    const x = centers[1] + side * Math.round((centers[1] - centers[0]) * (floor ? 0.8 : 0.54))
    return {
      x: (i ? x : Math.round(gate / 2)) + offset - 12,
      y: i ? 211 : 339,
      pose: walking ? [2, 1, 0, 1][Math.floor(phase / 5) % 4] : 1,
      row: walking ? (phase < 24 ? 2 : 1) : 0,
    }
  })
  return [stairs, ...guests, { x: gate, y: bottom - 35 }]
}

function upstairs(ctx, tile, room, floor, t) {
  const mid = room.centers[1]
  if (floor === 1) {
    ctx.fillStyle = '#171336'
    ctx.fillRect(34, 48, room.width - 68, 57)
    for (let x = 40; x < room.width - 42; x += 6) {
      const bars = 3 + Math.round(3 * Math.sin(x * 0.05 + t * 0.5) + 4 * Math.abs(Math.sin(x + t * 0.3)))
      for (let i = 0; i < bars; i++) {
        ctx.fillStyle = i < 4 ? '#307e9c' : i < 7 ? '#5addce' : '#ffb395'
        ctx.fillRect(x, 99 - i * 5, 4, 3)
      }
    }
    tile(512, 88, 112, 56, mid - 84, 68, 168, 78)
    for (const side of [-1, 1]) {
      tile(624, 256, 16, 32, mid + side * 104 - 8, 109)
      tile(736, 256, 32, 16, mid + side * 53 - 16, 104)
    }
  } else {
    ctx.fillStyle = '#171936'
    ctx.fillRect(34, 46, room.width - 68, 72)
    for (let i = 0; i < room.width / 7; i++) {
      ctx.fillStyle = (t + i) % 7 ? '#987db8' : '#fff9cf'
      ctx.fillRect(36 + i * 7 % (room.width - 72), 50 + i * 17 % 42, 1, 1)
    }
    for (let y = -11; y <= 11; y++) {
      const r = Math.round(Math.sqrt(121 - y * y))
      ctx.fillStyle = y < 4 ? '#fff2bb' : '#ffc69a'
      ctx.fillRect(mid - r, 66 + y, r * 2 + 1, 1)
    }
    for (let x = 34; x < room.width - 34; x += 12) {
      const h = 9 + x * 17 % 31
      ctx.fillStyle = '#42345f'
      ctx.fillRect(x, 118 - h, 11, h)
      ctx.fillStyle = '#f0a590'
      for (let y = 121 - h; y < 114; y += 5) ctx.fillRect(x + (y % 2 ? 2 : 7), y, 2, 2)
    }
    for (let x = 30; x < room.width - 32; x += 16) tile(736, 80, 16, 16, x, 106)
    for (const side of [-1, 1]) tile(608, 320, 48, 64, mid + side * 84 - 24, 82)
  }
}

export function layout(w, h) {
  const scale = Math.min(w / 320, h / 236)
  const width = Math.round(w / scale)
  const height = Math.round(h / scale)
  const mid = Math.round(width / 2)
  const gap = Math.round(width * 106 / 360)
  const top = Math.max(0, Math.round((height - 412) * 0.35))
  return { width, height, top, bottom: Math.max(412, height - top), centers: [mid - gap, mid, mid + gap] }
}
export const approachY = 172
export function nearbyCabinet(actor, room) {
  return room.centers.findIndex((x) => Math.hypot(actor.x - x, actor.y - approachY) <= 24)
}

// Jephed's 000.png has front, left, right and back rows. The middle column is idle.
export function move(actor, dx, dy, reduced, room, floor = 0) {
  let x = Math.max(42, Math.min(room.width - 42, actor.x + dx))
  let y = Math.max(floor ? 153 : 169, Math.min(room.bottom - 20, actor.y + dy))
  const gate = passage(room, floor)
  if (actor.y > 231 && actor.y < 292) x = Math.max(gate - 22, Math.min(gate + 22, x))
  if (Math.abs(x - gate) > 22) {
    if (actor.y <= 231) y = Math.min(231, y)
    if (actor.y >= 292) y = Math.max(292, y)
  }
  const distance = Math.hypot(x - actor.x, y - actor.y)
  if (distance) actor.row = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0
  actor.distance = distance && !reduced ? actor.distance + distance : 0
  actor.pose = actor.distance ? [2, 1, 0, 1][Math.floor(actor.distance / 10) % 4] : 1
  actor.x = x
  actor.y = y
}

function sheet(ctx, id) {
  const image = document.getElementById(id)
  ctx.imageSmoothingEnabled = false
  return (sx, sy, w, h, x, y, width = w, height = h) =>
    ctx.drawImage(image, sx, sy, w, h, Math.round(x), Math.round(y), width, height)
}

// Tint only the patterned carpet. Leave the original sheet and cabinet colors intact.
function carpet(ctx, tile, width, height, top, floor) {
  for (let x = 0; x < width; x += 32) for (let y = 0; y < height; y += 32) tile(224, 128, 32, 32, x, y)
  ctx.fillStyle = '#381b30ce'
  ctx.fillRect(0, 0, width, height)
  if (top === undefined) return
  const bottom = height - 12
  for (let x = 32; x < width - 32; x += 32)
    for (let y = top + 128; y < bottom; y += 32)
      tile(224, 0, Math.min(32, width - 32 - x), Math.min(32, bottom - y), x, y)
  ctx.fillStyle = ['#892e54b0', '#1e4989d9', '#482672d9'][floor]
  ctx.fillRect(32, top + 128, width - 64, bottom - top - 128)
  for (const x of [30, width - 32]) {
    ctx.fillStyle = '#c75c5b'
    ctx.fillRect(x, top + 128, 2, bottom - top - 128)
    ctx.fillStyle = '#ef9344'
    for (let y = top + 131; y < bottom; y += 8) ctx.fillRect(x, y, 2, 3)
  }
}

// The first two frames pop the paired caps into place before the scroll unrolls.
const scrollWidths = [0, 0, 0, 12, 38, 64, 76]

export function draw(ctx, actor, tokens, scroll, room, retryCabinet, prompt, scene = {}) {
  const { floor = 0, guests, spots = [], nearbySpot } = scene
  const { width, top, bottom, centers } = room
  const mid = centers[1]
  const t = Math.floor(scroll / 3)
  const tile = sheet(ctx, 'tiles')
  const slots = sheet(ctx, 'slots')
  const lights = sheet(ctx, 'lights')
  const walker = sheet(ctx, 'walker')
  const text = (str, x, y, size, color) => {
    ctx.font = size + 'px KenPixel, monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText(str, x, y)
  }
  ctx.save()
  const offset = cameraTop(room, actor)
  if (offset !== top) ctx.translate(0, offset - top)
  carpet(ctx, tile, width, bottom + top, top, floor)
  if (top) ctx.translate(0, top)
  for (let x = 0; x < width; x += 16) {
    tile(704 + ((x / 16) % 4) * 16, 368, 16, 16, x, 106)
    tile(736, 82, 16, 14, x, bottom - 14)
  }
  for (const x of [2, width - 34]) {
    tile(400, 328, 32, 56, x, 4, 32, 120)
    tile(608, 320, 48, 64, x - 8, 93)
    if (x === 2) tile(656, 324, 32, 32, x, 181)
  }
  // Extend the wall trim on tall screens.
  if (top >= 20)
    for (let x = 0; x < width; x += 16) tile(704 + ((x / 16) % 4) * 16, 368, 16, 16, x, -top)
  // Use the cabinet's dark display as the illuminated venue sign.
  slots(32, 1, 16, 10, mid - 141, 0, 282, 47)
  for (let i = 0; i < 7; i++) lights(((i + t) % 2) * 16, 0, 16, 5, mid - 110 + i * 32, 4, 32, 6)
  for (const x of [mid - 124, mid + 106]) tile(x < mid ? 800 : 848, 400, 16, 16, x, 17, 19, 19)
  const title = floors[floor].toUpperCase()
  text(title, mid, 36, 22, '#ff8b60')
  text(title, mid, 34, 22, '#ffeaa2')
  if (floor) upstairs(ctx, tile, room, floor, t)
  lowerHall(ctx, tile, text, room, floor, t)
  const nearby = nearbyCabinet(actor, room)
  const labels = (actor.labels ??= centers.map(() => 0))
  const machines = floor ? [] : centers
  machines.forEach((x, i) => {
    const complete = tokens.includes(i === 2 ? 3 : i)
    const frame = complete ? 0 : 9 + ((t + i * 6) % 24)
    const near = i === nearby
    const end = scrollWidths.length - 1
    const step = scroll ? 1 : end
    const stage = near ? Math.min(end, labels[i] + step) : Math.max(0, labels[i] - step)
    labels[i] = stage
    if (stage) {
      const width = scrollWidths[stage]
      const left = x - width / 2
      const height = stage === 1 ? 10 : stage === 2 ? 18 : 16
      const top = 57 - height / 2
      tile(400, 336, 2, 9, left - 6, top, 6, height)
      tile(430, 336, 2, 9, left + width, top, 6, height)
      if (width) {
        tile(402, 337, 1, 1, left, 49, width, 16)
        ctx.save()
        ctx.beginPath()
        ctx.rect(left, 49, width, 16)
        ctx.clip()
        text(
          complete ? 'CLEARED' : ['LUCKY 7', 'DOUBLE DOWN', tokens.includes(2) ? 'VAULT II' : 'VAULT I'][i],
          x,
          61,
          9,
          complete ? '#9f98ae' : '#ffdf93',
        )
        ctx.restore()
      }
    }
    slots((frame % 8) * 32, Math.floor(frame / 8) * 48, 20, 44, x - 16, 66, 40, 88)
    if (!complete) {
      if (near && (retryCabinet == null || retryCabinet === i)) {
        const y = 75 + ([0, 5, -2, -1][stage] ?? 0)
        tile(400, 336, 32, 9, x + 20, y, 18, 18)
        ctx.fillStyle = '#ef9344'
        ctx.fillRect(x + 21, y + 1, 16, 16)
        ctx.fillStyle = '#ffeaa2'
        ctx.fillRect(x + 21, y + 1, 16, 14)
        text(prompt, x + 29, y + 13, 10, '#25132e')
      }
      for (let bulb = 0; bulb < 4; bulb++) {
        ctx.globalAlpha = (bulb + i + t) % 4 < 2 ? 1 : 0.42
        lights(((i + t) % 2) * 16 + bulb * 4, 1, 3, 4, x - 11 + bulb * 6, 76, 4, 6)
      }
      ctx.globalAlpha = 1
      for (let j = 0; j < 3; j++) {
        const left = x - 10 + 8 * j
        // The original reel windows are 6 × 18 with two black pixels between them.
        tile(448, 260, 2, 2, left, 114, 6, 18)
        const start = scroll ? scroll + 12 * i + 8 * j : 6 * (strip.indexOf(payline[j]) + strip.length - 1)
        for (let y = 114; y < 132;) {
          const pixel = start + y - 114
          const offset = pixel % 6
          const height = Math.min(6 - offset, 132 - y)
          const id = strip[Math.floor(pixel / 6) % strip.length]
          sheet(ctx, id)(0, (offset * 32) / 6, 32, (height * 32) / 6, left, y, 6, height)
          y += height
        }
        ctx.fillStyle = '#42152255'
        ctx.fillRect(left, 114, 6, 6)
        ctx.fillRect(left, 126, 6, 6)
      }
    }
  })
  for (let i = 1; i < machines.length; i++) {
    const x = Math.round((machines[i - 1] + machines[i]) / 2)
    tile(656, 320, 16, 48, x - 9, 86, 18, 54)
    tile(784, 304, 32, 16, x - 12, 139, 24, 12)
  }
  for (const [i, spot] of spots.entries()) {
    const { x, y, pose, row } = spot
    const near = i === nearbySpot
    if (i === 0 || i === 3) {
      tile(368, floor === 1 ? 160 : 32, 48, 50, x - 19, y - 42, 38, 42)
      ctx.fillStyle = '#20142d'
      ctx.fillRect(x - 18, y - 55, 36, 13)
      text(near ? prompt : 'STAIRS', x, y - 45, 8, near ? '#6df7ce' : '#ffda79')
      text((floor + 1) + 'F', x, y + 10, 8, '#ffda79')
    } else {
      sheet(ctx, guests[i - 1].sprite)(pose * 20, row * 32, 20, 32, x - 10, y - 31)
      const bob = scroll && (t + i) % 6 < 3 ? 1 : 0
      ctx.fillStyle = near ? '#6df7ce' : '#ffeaa2'
      ctx.fillRect(x - 9, y - 46 + bob, 18, 11)
      ctx.fillRect(x - 2, y - 35 + bob, 4, 2)
      if (near) text(prompt, x, y - 37 + bob, 8, '#25132e')
      else {
        ctx.fillStyle = '#25132e'
        for (const dx of [-5, -1, 3]) ctx.fillRect(x + dx, y - 42 + bob, 2, 2)
      }
    }
  }
  walker(actor.pose * 20, actor.row * 32, 20, 32, actor.x - 10, actor.y - 31)
  ctx.restore()
}

// Reuse the machine face, side panels, chip racks and curved bar as foreground layers.
export function drawCabinet(ctx, t = 0, arm) {
  const tile = sheet(ctx, 'tiles'),
    slots = sheet(ctx, 'slots'),
    lamps = sheet(ctx, 'lights')
  carpet(ctx, tile, 320, 156)
  for (const x of [4, 284]) {
    tile(400, 328, 32, 56, x, 0, 32, 131)
    tile(608, 320, 48, 64, x - 8, 71)
  }
  slots(32, 10, 16, 33, 48, 8, 224, 131)
  slots(32, 1, 16, 10, 55, -2, 210, 36)
  slots(33, 23, 14, 1, 62, 37, 196, 73)
  for (const x of [60, 244]) for (let j = 0; j < 4; j++) tile(704 + 16 * j, 368, 16, 16, x, 43 + j * 16)
  for (const y of [32, 108]) {
    for (let i = 0; i < 13; i++) {
      const phase = (y === 32 ? 12 - i : i) + t
      ctx.globalAlpha = [1, 0.84, 0.46, 0.32, 0.46][phase % 5]
      lamps((phase % 2) * 16, 0, 16, 5, 56 + i * 16, y)
    }
  }
  ctx.globalAlpha = 1
  tile(512, 88, 112, 56, 0, 130, 320, 56)
  tile(784, 304, 32, 16, 60, 134, 40, 20)
  tile(736, 256, 32, 16, 220, 134, 42, 21)
  tile(846, 400, 18, 16, 206, 8)
  tile(800, 400, 16, 16, 97, 8)
  if (arm) {
    sheet(arm, 'slots')(49, 32, 1, 5, 8, 12, 6, 55)
    sheet(arm, 'tiles')(704, 400, 16, 16, 0, 0, 22, 22)
  }
}
