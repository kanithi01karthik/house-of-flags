import { randomInt } from 'node:crypto'

export const factions = ['Hearts', 'Clubs', 'Diamonds', 'Spades']
export const prizes = [
  { symbol: 'cherry', chance: 12, multiplier: 2 },
  { symbol: 'bell', chance: 6, multiplier: 4 },
  { symbol: 'bar', chance: 3, multiplier: 8 },
]
const odds = 'Triples pay ' + prizes.map((p) => p.symbol + ' ' + p.multiplier + '× (' + p.chance + '%)').join(', ') +
  '. Mixed ' + (100 - prizes.reduce((sum, p) => sum + p.chance, 0)) + '% · Jackpot 0%.'
export const levels = [
  {
    name: 'Lucky 7',
    token: 'Wild',
    verb: 'splice',
    files: ['active', 'catalog'],
    goal: 'Trace six stops on the broken reel.',
    hint: 'Draw the ring in the starting direction. Keep stride and direction separate. Only the landing pad changes them.',
    why: 'You reconstructed the hidden reel sequence.',
  },
  {
    name: 'Double Down',
    token: 'Echo',
    verb: 'echo',
    files: ['retired', 'history'],
    goal: 'Replay six retired tickets in spin order.',
    hint: 'Subtract each clock’s sync reading. Add 100 if negative. Cross out late spins before comparing symbols.',
    why: 'The cashier accepted a replay of six spent tickets.',
  },
  {
    name: 'The Vault I',
    token: 'Crown',
    verb: 'equip',
    files: ['rules', 'badges'],
    goal: 'Match guest badges to the six gold locks.',
    hint: 'Write grants and denials in separate columns for each group. Merge both groups before crossing out denied digits.',
    why: 'Combining guest roles opened all six gold locks.',
  },
  {
    name: 'The Vault II',
    token: 'Star',
    verb: 'swap',
    files: ['sealed', 'delivery'],
    goal: 'Find the forged report and rebuild the carousel.',
    hint: 'Follow reports around loops. Distances must sum to a multiple of 8. Subtract when following a report backwards.',
    why: 'You isolated the forged reading and recovered the delivery sequence.',
  },
].map((level, i) => ({ ...level, odds, cost: 25 * (i + 1), jackpot: 1000 * (i + 1) }))

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

const letters = (count) => shuffle([...'ABCDEFGHJKLMNPQRSTUVWXY']).slice(0, count)

function reel() {
  const ring = letters(10)
  const links = ring.map((pad, i) => shuffle([pad, ring[(i + 1) % 10]]).join(''))
  // Work backwards from six distinct landings to give every stop a consistent gear.
  const stops = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6)
  const reverse = shuffle(stops.slice(0, 5)).slice(0, 3)
  const gears = ring.map(() => randomInt(10))
  let direction = 1
  let stride = stops[0]
  for (let i = 0; i < stops.length - 1; i++) {
    const pad = stops[i]
    if (reverse.includes(pad)) direction *= -1
    const next = (direction * (stops[i + 1] - pad) + 10) % 10
    gears[pad] = (next - stride + 10) % 10
    stride = next
  }
  return {
    answer: stops.map((i) => ring[i]).join(''),
    files: [
      'Move the stride in links. Record the landing letter, then add its gear to the stride and keep only the last digit. Reverse direction on marked landings. Repeat for six letters.\n' +
        'Start ' + ring[0] + ' toward ' + ring[1] + '\nStride ' + stops[0] + '\nReverse ' + reverse.map((i) => ring[i]).join(' '),
      'Each pair links neighbors in either direction. Each gear is a letter and a digit.\nLINKS\n' +
        shuffle(links).join(' ') + '\nGEARS\n' + shuffle(ring.map((pad, i) => pad + gears[i])).join(' '),
    ],
  }
}

function tickets() {
  const [red, blue] = shuffle(Array.from({ length: 60 }, (_, i) => i + 20))
  const times = shuffle(Array.from({ length: 100 }, (_, i) => i))
  const tape = []
  const closes = []
  const wins = []
  for (const [i, ticket] of letters(10).entries()) {
    const [early, middle, late] = times.splice(0, 3).sort((a, b) => a - b)
    const close = randomInt(2) ? middle : late
    const valid = close === middle ? early : middle
    const other = valid === early ? middle : early
    const seven = i < 6 ? valid : other
    closes.push(ticket + ' ' + close)
    if (i < 6) wins.push({ ticket, tick: valid })
    const clocks = shuffle(['R', 'B'])
    for (const tick of [early, middle]) {
      const clock = clocks.pop()
      const local = (tick + (clock === 'R' ? red : blue)) % 100
      tape.push([ticket, clock, local, tick === seven ? '7' : 'X'].join(' '))
    }
  }
  return {
    answer: wins.sort((a, b) => a.tick - b.tick).map((win) => win.ticket).join(''),
    files: [
      'Use each ticket’s last spin strictly BEFORE its close tick. Keep sevens only. Enter ticket letters by spin tick, earliest first. Clock readings at tick 0 follow.\nSync R ' +
        red + ' B ' + blue + '\nCLOSE\n' + shuffle(closes).join('\n'),
      'Ticket / clock / reading / symbol. Both clocks advance once per tick and wrap from 99 to 0. All spins occurred in ticks 0–99.\nTAPE\n' + shuffle(tape).join('\n'),
    ],
  }
}

function badges() {
  const digits = shuffle([...'123456'])
  const roles = []
  const groups = []
  const pairs = []
  for (let i = 0; i < 6; i++) {
    roles.push('R' + i + ' ' + digits[i] + digits[(i + 1) % 6])
    groups.push('G' + i + ' R' + i + ' R' + ((i + 2) % 6) + ' -' + digits[(i + 1) % 6])
    for (let j = 0; j < i; j++) pairs.push([i, j])
  }
  shuffle(pairs)
  const locks = []
  // Each group grants four consecutive digits around the ring and vetoes the second.
  const rows = letters(10).map((letter, i) => {
    const pair = pairs[i]
    const allowed = digits.filter((_, k) => {
      const offsets = pair.map((g) => (k - g + 6) % 6)
      return !offsets.includes(1) && offsets.some((n) => n < 4)
    })
    locks.push({ letter, mask: allowed.sort().join('') })
    return letter + ' G' + pair[0] + ' G' + pair[1]
  })
  const targets = shuffle(locks).slice(0, 6)
  return {
    answer: targets.map((t) => t.letter).join(''),
    files: [
      'Each digit is a permission. R grants its digits. G inherits both R roles and denies the minus digit. Match each lock EXACTLY in order.\nLOCKS\n' +
        targets.map((t) => t.mask).join(' ') + '\nROLES\n' + roles.concat(groups).join('\n'),
      'Enter the badge letters. Combine both groups per badge. Either group’s denial overrides all grants.\nBADGES\n' + rows.join('\n'),
    ],
  }
}

function carousel() {
  const crates = letters(8)
  const slots = shuffle([0, 1, 2, 3, 4, 5, 6, 7])
  const pick = shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 6)
  // Cube edges keep all slots connected even after discarding any two suspected reports.
  const reports = []
  const forged = randomInt(12)
  for (let i = 0; i < 8; i++) {
    for (const bit of [1, 2, 4]) {
      if (i & bit) continue
      const [a, b] = shuffle([slots[i], slots[i | bit]])
      let distance = (b - a + 8) % 8
      if (reports.length === forged) distance = (distance - 1 + randomInt(1, 7)) % 7 + 1
      reports.push([crates[a], crates[b], distance].join(' '))
    }
  }
  return {
    answer: pick.map((i) => crates[i]).join(''),
    files: [
      'Slots run clockwise from 0 to 7, then wrap. One crate per slot. Enter the letters in Pick order.\nZero ' + crates[0] + '\nPick ' + pick.join(' '),
      'Exactly one distance is false. A B 3 means B is three slots clockwise from A.\nREPORTS\n' + shuffle(reports).join('\n'),
    ],
  }
}

export function puzzles() {
  return [reel(), tickets(), badges(), carousel()]
}

export function interpret(level, puzzle, command, balance, random = randomInt) {
  const [verb, arg, ...rest] = command.trim().toLowerCase().split(/\s+/)
  const files = level.files.join('   ')
  if (!arg) {
    if (verb === 'spin') {
      if (balance < level.cost)
        return { text: 'You need ' + level.cost + ' credits to spin. You can still solve the puzzle.' }
      let roll = random(100)
      for (const { symbol, chance, multiplier } of prizes) {
        if (roll < chance) {
          const payout = level.cost * multiplier
          const delta = payout - level.cost
          return {
            spin: true, symbols: Array(3).fill(symbol), payout, delta,
            text: 'Triple ' + symbol + ' · ' + multiplier + '× pays ' + payout + ' · Net +' + delta,
          }
        }
        roll -= chance
      }
      const strip = ['cherry', 'lemon', 'grapes', 'bell', 'bar', '7']
      const a = strip[random(strip.length)]
      const b = strip[random(strip.length)]
      const last = a === b ? strip.filter((symbol) => symbol !== a) : strip
      const symbols = [a, b, last[random(last.length)]]
      return { spin: true, symbols, payout: 0, delta: -level.cost, text: symbols.join(' · ') + ' / No match' }
    }
    if (verb === 'hint') return { text: level.hint }
    if (verb === 'list') return { text: files }
    if (verb === 'help')
      return {
        text: 'list · read <file> · hint · spin (−' + level.cost + ') · ' + level.verb +
          ' <six letters>\nFiles: ' + files + '\n' + level.odds,
      }
  }
  if (!rest.length && verb === 'read' && level.files.includes(arg))
    return { text: puzzle.files[level.files.indexOf(arg)] }
  if (!rest.length && verb === level.verb && /^[a-z]{6}$/.test(arg ?? '')) {
    return arg.toUpperCase() === puzzle.answer
      ? { win: true, delta: level.jackpot, text: level.why }
      : {
          miss: true,
          delta: -Math.min(balance, level.cost),
          text: 'Rejected. Check the evidence and try again.',
        }
  }
  return {
    text: 'Try read ' + level.files[0] + ' or ' + level.verb + ' <six letters together>. Type help for commands.',
  }
}
