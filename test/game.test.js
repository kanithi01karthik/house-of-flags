import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync, constants } from 'node:sqlite'
import { request } from '../checks/request.mjs'
import { createServer } from '../server.js'
import { solve } from '../checks/solve.mjs'

async function fixture(t, random = (limit) => limit - 1) {
  const db = new DatabaseSync(':memory:')
  const server = createServer({ db, random, clientId: 'test', verify: async (credential) => JSON.parse(credential) })
  const base = 'http://localhost'
  t.after(() => db.close())
  let marker,
    cookie = ''
  async function api(route, body, expected = 200, origin = base) {
    const res = await request(
      server,
      '/api/' + route,
      body ? 'POST' : 'GET',
      { cookie, origin, 'content-type': 'application/json' },
      body && JSON.stringify({ marker, ...body }),
    )
    cookie = res.headers['set-cookie']?.split(';')[0] ?? cookie
    const result = JSON.parse(res.body)
    if (result.marker) marker = result.marker
    assert.equal(res.status, expected, JSON.stringify(result))
    return result
  }
  const play = (level, command, id = crypto.randomUUID(), status = 200) =>
    api('play', { level, command, id }, status)
  async function login(sub) {
    const { nonce } = await api('state')
    return api('login', { credential: JSON.stringify({ sub, nonce }) })
  }
  const answer = (level) => solve(level, async (cmd) => (await play(level, cmd)).text)
  return { api, play, login, answer, db }
}
test('four jackpots pay once, wrong answers share a wallet and retries are free', async (t) => {
  const { api, play, answer } = await fixture(t)
  await api('practice', {})
  await play(3, 'spin', undefined, 409)
  let balance = 1000
  for (const level of [0, 1, 2, 3]) {
    const cmd = await answer(level)
    for (const free of ['spin extra', 'hint', 'list', 'help', 'read ../../file', cmd.split(' ')[0]]) {
      assert.equal((await play(level, free)).player.balance, balance)
    }
    const spinId = crypto.randomUUID()
    balance -= [25, 50, 75, 100][level]
    for (let retry = 0; retry < 2; retry++) {
      const spin = await play(level, ' Spin ', spinId)
      assert.equal(spin.spin, true)
      assert.equal(spin.player.balance, balance)
      assert.equal(spin.player.tokens.length, level)
    }
    const id = crypto.randomUUID()
    const miss = cmd.split(' ')[0] + ' ZZZZZZ'
    balance -= [25, 50, 75, 100][level]
    for (let retry = 0; retry < 2; retry++)
      assert.equal((await play(level, miss, id)).player.balance, balance)
    const win = crypto.randomUUID()
    await Promise.all([play(level, cmd, win), play(level, cmd, win)])
    balance += [1000, 2000, 3000, 4000][level]
    const { player } = await api('state')
    assert.equal(player.balance, balance)
    assert.equal(player.tokens.length, level + 1)
    await play(level, cmd, undefined, 409)
  }
  assert.deepEqual((await api('board')).players, [])
})
test('spins require the full price, update faction net and leave exploits playable at zero', async (t) => {
  const { api, play, login, answer } = await fixture(t)
  await login('Cash')
  await api('profile', { alias: 'Cash', faction: 'Clubs' })
  for (let i = 0; i < 13; i++) await play(2, 'spin')
  const refused = await play(1, 'spin')
  assert.equal(refused.player.balance, 25)
  assert.ok(!refused.spin)
  assert.match(refused.text, /need 50/i)
  assert.equal((await play(0, 'spin')).player.balance, 0)
  assert.equal((await api('board')).factions.find((f) => f.name === 'Clubs').net, -1000)
  assert.ok(!(await play(0, 'spin')).spin)
  assert.equal((await play(0, await answer(0))).player.balance, 1000)
})
test('loss floor lets a broke player recover', async (t) => {
  const { api, play, answer } = await fixture(t)
  await api('practice', {})
  for (let i = 0; i < 15; i++) await play(2, 'equip ZZZZZZ')
  assert.equal((await api('state')).player.balance, 0)
  assert.equal((await play(2, await answer(2))).player.balance, 3000)
})
test('verified identity, alias locking, ties and faction net winnings survive sign out', async (t) => {
  const { api, play, answer, login } = await fixture(t)
  await api('state')
  await api('login', { credential: '{"sub":"x","nonce":"bad"}' }, 401)
  await api('practice', {}, 403, 'https://other.example')
  await api('play', {}, 401)
  for (const sub of ['Alpha', 'Bravo']) {
    await login(sub)
    if (sub === 'Bravo') await api('profile', { alias: 'alpha', faction: 'Clubs' }, 409)
    await api('profile', { alias: sub, faction: 'Hearts', balance: 99999 })
    await api('profile', { alias: 'Other', faction: 'Clubs' }, 409)
    await api('logout', {})
  }
  assert.deepEqual(
    (await api('board')).players.map((p) => p.rank),
    [1, 1],
  )
  await login('Alpha')
  await play(1, 'echo ZZZZZZ')
  assert.equal((await api('board')).factions.find((f) => f.name === 'Hearts').net, -50)
  await api('logout', {})
  await login('Bravo')
  await play(0, await answer(0))
  await api('logout', {})
  assert.equal((await login('Alpha')).player.balance, 950)
  const { players, factions } = await api('board')
  assert.deepEqual(
    players.map((p) => p.alias),
    ['Bravo', 'Alpha'],
  )
  assert.equal(factions.length, 4)
  assert.equal(factions[0].net, 950)
})
test('a second device sees the saved wallet and cannot re-enter a collected level', async (t) => {
  const { api, play, login, answer, db } = await fixture(t)
  await login('Persistent')
  await api('profile', { alias: 'Gamer', faction: 'Spades' })
  const solution = await answer(0)
  const attempts = await Promise.all([play(0, solution), play(0, solution, undefined, 409)])
  assert.equal(attempts[0].player.balance, 2000)
  const fresh = createServer({ db, clientId: 'test', verify: async (credential) => JSON.parse(credential) })
  const challenge = await request(fresh, '/api/state', 'GET', {})
  const cookie = challenge.headers['set-cookie'].split(';')[0]
  const credential = JSON.stringify({ sub: 'Persistent', nonce: JSON.parse(challenge.body).nonce })
  const restored = await request(
    fresh,
    '/api/login',
    'POST',
    { origin: 'http://localhost', cookie, 'content-type': 'application/json' },
    JSON.stringify({ credential }),
  )
  assert.deepEqual(JSON.parse(restored.body).player, {
    alias: 'Gamer',
    faction: 'Spades',
    practice: false,
    balance: 2000,
    tokens: [0],
  })
})

test('a stale practice tab cannot write to a different session', async (t) => {
  const { api, login } = await fixture(t)
  const practice = await api('practice', {})
  await api('logout', {})
  await login('New')
  await api('profile', { alias: 'Nova', faction: 'Spades' })
  await api(
    'play',
    { marker: practice.marker, command: 'splice ZZZZZZ', level: 0, id: crypto.randomUUID() },
    401,
  )
  assert.equal((await api('state')).player.balance, 1000)
})
test('a normal spin cannot reuse a receipt for a different operation', async (t) => {
  const { api, play, answer } = await fixture(t)
  await api('practice', {})
  const id = crypto.randomUUID()
  await play(0, await answer(0), id)
  await play(1, 'spin', id, 409)
})
test('licensed media are served with the expected formats', async (t) => {
  const { db } = await fixture(t)
  const server = createServer({ db })
  const shader = await request(server, '/crt.js', 'GET', {})
  assert.equal(shader.headers['content-type'], 'text/javascript')
  assert.match(shader.body.toString(), /gl_FragColor/)
  for (const [name, type] of [
    ['kenpixel.ttf', 'font/ttf'],
    ['bell.oga', 'audio/ogg'],
    ['complete.oga', 'audio/ogg'],
  ]) {
    const res = await request(server, '/' + name, 'GET', {})
    assert.equal(res.headers['content-type'], type)
    assert.ok(res.body.length > 5000)
  }
})

test('reset restores practice across all machines and rejects stale commands', async (t) => {
  const { api, play, answer } = await fixture(t)
  await api('reset', {}, 401)
  const { marker } = await api('practice', {})
  for (let i = 0; i < 4; i++) await play(i, await answer(i))
  const reset = await api('reset', {})
  assert.equal(reset.player.balance, 1000)
  assert.deepEqual(reset.player.tokens, [])
  assert.deepEqual((await api('state')).player, reset.player)
  await api('play', { marker, level: 0, command: 'spin', id: crypto.randomUUID() }, 401)
  await play(3, 'spin', undefined, 409)
  assert.equal((await play(2, 'spin')).player.balance, 925)
})

test('ranked players cannot reset their wallet, tokens or standings', async (t) => {
  const { login, api, play, answer } = await fixture(t)
  await login('Tester')
  await api('profile', { alias: 'Tester', faction: 'Clubs' })
  const { player } = await play(0, await answer(0))
  const before = await api('board')
  await api('reset', { practice: true }, 403)
  assert.deepEqual((await api('state')).player, player)
  assert.deepEqual(await api('board'), before)
})

test('visitors behind one proxy can sign in together while one session stays limited', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 100000 })
  const { api, login } = await fixture(t)
  for (let i = 0; i < 82; i++) {
    await login('Visitor' + i)
    await api('logout', {})
  }
  await api('state')
  for (let i = 0; i < 80; i++) await api('login', { credential: '{}' }, 401)
  await api('login', { credential: '{}' }, 429)
  t.mock.timers.tick(10000)
  await login('Next')
})

test('practice logout removes the wallet and its receipts and tokens', async (t) => {
  const { api, play, answer, db } = await fixture(t)
  await api('practice', {})
  await play(0, await answer(0))
  await api('logout', {})
  for (const table of ['players', 'tokens', 'receipts'])
    assert.equal(db.prepare('SELECT count(*) AS n FROM ' + table).get().n, 0, table)
})

test('expiry and startup reclaim abandoned practice only', async (t) => {
  const { api, login, play, answer, db } = await fixture(t)
  await login('Keeper')
  await api('profile', { alias: 'Keeper', faction: 'Hearts' })
  const ranked = await play(1, await answer(1))
  await api('logout', {})
  await api('practice', {})
  await play(0, await answer(0))
  db.exec('UPDATE sessions SET expires=0')
  await api('state')
  assert.equal(db.prepare('SELECT count(*) AS n FROM players').get().n, 1)
  await api('practice', {})
  const active = await play(0, 'spin')
  db.exec("INSERT INTO players(puzzles) VALUES ('[]')")
  createServer({ db })
  assert.equal(db.prepare('SELECT count(*) AS n FROM players').get().n, 2)
  assert.deepEqual((await api('state')).player, active.player)
  await api('logout', {})
  assert.deepEqual((await login('Keeper')).player, ranked.player)
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipts').get().n, 1)
})

test('a charged play loads the player and token list only once', async (t) => {
  const { api, play, db } = await fixture(t)
  await api('practice', {})
  const reads = []
  db.setAuthorizer((action, table, column) => {
    if (
      action === constants.SQLITE_READ &&
      (column === 'puzzles' || (table === 'tokens' && column === 'player'))
    )
      reads.push(table)
    return constants.SQLITE_OK
  })
  const spin = await play(0, 'spin')
  db.setAuthorizer(null)
  assert.equal(spin.player.balance, 975)
  assert.deepEqual(spin.player, (await api('state')).player)
  assert.deepEqual(reads, ['players', 'tokens'])
})

test('out-of-order jackpots and old receipts return the current wallet and ordered tokens', async (t) => {
  const { api, play, answer } = await fixture(t)
  await api('practice', {})
  const id = crypto.randomUUID()
  const first = await answer(2)
  await play(2, first, id)
  const win = await play(0, await answer(0))
  assert.deepEqual(win.player.tokens, [0, 2])
  assert.equal(win.player.balance, 5000)
  assert.deepEqual((await play(2, first, id)).player, win.player)
  assert.deepEqual((await api('state')).player, win.player)
})

test('legacy puzzles upgrade once without changing the wallet, receipts or earned tokens', async (t) => {
  const { api, play, answer, db } = await fixture(t)
  await api('practice', {})
  const id = crypto.randomUUID()
  const win = await answer(0)
  await play(0, win, id)
  const old = Array(4).fill({ answer: 'A12', files: ['old', 'old'] })
  db.prepare('UPDATE players SET puzzles=?').run(JSON.stringify(old))
  const clue = await play(1, 'read retired')
  assert.notEqual(clue.text, 'old')
  assert.equal((await play(1, 'read retired')).text, clue.text)
  assert.deepEqual((await play(0, win, id)).player, clue.player)
  assert.deepEqual(clue.player.tokens, [0])
  assert.equal(clue.player.balance, 2000)
  assert.ok((await play(1, await answer(1))).win)
})

test('a paid prize survives a retry and updates rank without awarding a token', async (t) => {
  let draws = 0
  const { api, play, login, answer } = await fixture(t, () => draws++)
  await login('Spinner')
  await api('profile', { alias: 'Spinner', faction: 'Clubs' })
  const id = crypto.randomUUID()
  const result = await play(0, 'spin', id)
  assert.deepEqual(await play(0, 'spin', id), result)
  assert.equal(draws, 1)
  assert.equal(result.payout, 50)
  assert.equal(result.player.balance, 1025)
  assert.deepEqual(result.player.tokens, [])
  assert.equal((await api('board')).factions[0].net, 25)
  assert.ok((await play(0, await answer(0))).win)
})
