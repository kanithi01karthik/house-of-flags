// Use only the two transcripts a player can read.
import assert from 'node:assert/strict'

function landings(active, catalog) {
  const [, start, next, stride, reverse] = active.match(/Start (.) toward (.)\nStride (\d)\nReverse (.+)/)
  const [, links, gears] = catalog.split(/\n(?:LINKS|GEARS)\n/)
  const ring = [start, next]
  while (ring.length < 10) {
    const edges = links.split(' ').filter((edge) => edge.includes(ring.at(-1)) && !edge.includes(ring.at(-2)))
    assert.equal(edges.length, 1)
    ring.push(edges[0].replace(ring.at(-1), ''))
  }
  assert.equal(new Set(ring).size, 10)
  assert.ok(links.split(' ').some((edge) => edge.includes(start) && edge.includes(ring.at(-1))))
  let step = Number(stride)
  return Array.from({ length: 6 }, () => {
    for (let i = 0; i < step; i++) ring.push(ring.shift())
    const letter = ring[0]
    step = (step + Number(gears.split(' ').find((pair) => pair.startsWith(letter))[1])) % 10
    if (reverse.includes(letter)) ring.splice(1, 9, ...ring.slice(1).reverse())
    return letter
  })
}

function replay(retired, history) {
  const [, red, blue] = retired.match(/Sync R (\d+) B (\d+)/)
  const spins = history.split('\nTAPE\n')[1].split('\n').map((line) => {
    const [ticket, clock, time, symbol] = line.split(' ')
    return { ticket, tick: (100 + Number(time) - (clock === 'R' ? red : blue)) % 100, symbol }
  }).sort((a, b) => a.tick - b.tick)
  return retired.split('\nCLOSE\n')[1].split('\n').map((line) => {
    const [id, close] = line.split(' ')
    return spins.findLast(({ ticket, tick }) => id === ticket && tick < Number(close))
  }).filter((spin) => spin.symbol === '7').sort((a, b) => a.tick - b.tick).map((spin) => spin.ticket)
}

function unlock(rules, badges) {
  const [, locks, roles] = rules.split(/\n(?:LOCKS|ROLES)\n/)
  const grants = new Map()
  for (const row of roles.split('\n')) {
    const [role, a, b, deny] = row.split(' ')
    grants.set(role, b ? [grants.get(a), grants.get(b), deny] : a)
  }
  const keys = badges.split('\nBADGES\n')[1].split('\n').map((line) => {
    const [badge, a, b] = line.split(' ')
    const rights = [...grants.get(a), ...grants.get(b)]
    const mask = [...'123456'].filter((p) => rights.some((r) => r.includes(p)) && !rights.includes('-' + p))
    return [mask.join(''), badge]
  })
  const lookup = new Map(keys)
  assert.equal(lookup.size, keys.length)
  return locks.split(' ').map((lock) => lookup.get(lock))
}

function carousel(sealed, delivery) {
  const [, zero, pick] = sealed.match(/Zero (.)\nPick (.+)/)
  const reports = delivery.split('\nREPORTS\n')[1].split('\n').map((row) => row.split(' '))
  const crates = new Set(reports.flatMap(([a, b]) => [a, b]))
  const solutions = []
  function search(order) {
    if (order.length === 8) {
      const errors = reports.filter(([a, b, n]) => (order.indexOf(b) - order.indexOf(a) + 8) % 8 !== Number(n))
      if (errors.length === 1) solutions.push(order)
      return
    }
    for (const crate of crates) if (!order.includes(crate)) search(order + crate)
  }
  search(zero)
  assert.equal(solutions.length, 1)
  return pick.split(' ').map((slot) => solutions[0][slot])
}

export async function solve(level, run) {
  const a = await run('read ' + ['active', 'retired', 'rules', 'sealed'][level])
  const b = await run('read ' + ['catalog', 'history', 'badges', 'delivery'][level])
  const code = [landings, replay, unlock, carousel][level](a, b).join('')
  assert.match(code, /^[A-Z]{6}$/)
  return ['splice', 'echo', 'equip', 'swap'][level] + ' ' + code
}
