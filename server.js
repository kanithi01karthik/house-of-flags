import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { levels, factions, puzzles, interpret } from './game.js'

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
async function verifyGoogle(token, clientId) {
  const { payload } = await jwtVerify(token, googleKeys, {
    audience: clientId,
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'exp', 'nonce'],
  })
  return payload
}

const secret = () => randomBytes(32).toString('hex')
const digest = (value) => createHash('sha256').update(value).digest('hex')
function check(ok, status = 400, message = 'Invalid request') {
  if (!ok) throw Object.assign(new Error(message), { status })
}
function rank(rows, key) {
  let rank = 0
  return rows.map((row, index) => {
    if (!index || rows[index - 1][key] !== row[key]) rank = index + 1
    return { ...row, rank }
  })
}

export function createServer({ db, clientId = '', verify = verifyGoogle, origin, random }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY, subject TEXT UNIQUE, alias TEXT UNIQUE COLLATE NOCASE,
      faction TEXT, balance INTEGER NOT NULL DEFAULT 1000 CHECK(balance>=0), puzzles TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY, player INTEGER REFERENCES players(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tokens (
      player INTEGER REFERENCES players(id), level INTEGER, PRIMARY KEY(player,level)
    );
    CREATE TABLE IF NOT EXISTS receipts (
      player INTEGER REFERENCES players(id), id TEXT, result TEXT, PRIMARY KEY(player,id)
    );
    CREATE INDEX IF NOT EXISTS sessions_player ON sessions(player);
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
    CREATE TRIGGER IF NOT EXISTS remove_practice_history
    BEFORE DELETE ON players WHEN OLD.subject IS NULL BEGIN
      DELETE FROM tokens WHERE player=OLD.id;
      DELETE FROM receipts WHERE player=OLD.id;
    END;
  `)
  const query = (sql) => db.prepare(sql)
  function pruneSessions(now, sweep = false) {
    const expired = query('DELETE FROM sessions WHERE expires<=?').run(now)
    if (expired.changes || sweep)
      db.exec(`DELETE FROM players WHERE subject IS NULL
        AND NOT EXISTS (SELECT 1 FROM sessions WHERE player=players.id)`)
  }
  pruneSessions(Date.now(), true)
  const tokens = (id) =>
    query('SELECT level FROM tokens WHERE player=? ORDER BY level')
      .all(id)
      .map((t) => t.level)
  const profile = (p) =>
    p && {
      alias: p.alias,
      faction: p.faction,
      practice: !p.subject,
      balance: p.balance,
      tokens: tokens(p.id),
    }
  function board() {
    const players = query(
      'SELECT alias,faction,balance FROM players WHERE subject IS NOT NULL AND alias IS NOT NULL ORDER BY balance DESC, alias',
    ).all()
    const teams = factions
      .map((name) => {
        const members = players.filter((p) => p.faction === name)
        return { name, count: members.length, net: members.reduce((sum, p) => sum + p.balance - 1000, 0) }
      })
      .sort((a, b) => b.net - a.net)
    return { players: rank(players, 'balance'), factions: rank(teams, 'net') }
  }

  function play(p, { command, level, id }) {
    const player = p.id
    check(Number.isInteger(level) && levels[level] && typeof command === 'string' && command.length <= 100)
    check(typeof id === 'string' && /^[\da-f-]{36}$/i.test(id))
    const state = profile(p)
    const prior = query('SELECT result FROM receipts WHERE player=? AND id=?').get(player, id)
    const fingerprint = digest(JSON.stringify([level, command]))
    if (prior) {
      const receipt = JSON.parse(prior.result)
      check(receipt.fingerprint === fingerprint, 409, 'Request ID already used.')
      return { ...receipt.result, player: state }
    }
    const owned = state.tokens
    check(
      !owned.includes(level) && (level !== 3 || owned.includes(2)),
      409,
      'Level unavailable. Return to the floor.',
    )
    let variants = JSON.parse(p.puzzles)
    if (variants[0].answer.length === 3) {
      variants = puzzles()
      query('UPDATE players SET puzzles=? WHERE id=?').run(JSON.stringify(variants), player)
    }
    const result = interpret(levels[level], variants[level], command, p.balance, random)
    if (result.delta !== undefined) {
      if (result.win) {
        query('INSERT INTO tokens VALUES (?,?)').run(player, level)
        owned.push(level)
        owned.sort((a, b) => a - b)
      }
      state.balance = query('UPDATE players SET balance=balance+? WHERE id=? RETURNING balance').get(
        result.delta,
        player,
      ).balance
      query('INSERT INTO receipts VALUES (?,?,?)').run(player, id, JSON.stringify({ fingerprint, result }))
    }
    return { ...result, player: state }
  }

  const limits = new Map()
  let limitWindow
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    function json(data, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      if (!path.startsWith('/api/')) {
        const media = { '/kenpixel.ttf': 'font/ttf', '/bell.oga': 'audio/ogg', '/complete.oga': 'audio/ogg' }
        if (/^\/art\/(walker|guest(?:003|012|018|023|025|028|031|037)|tiles|lights|slots|7|cherry|lemon|bell|grapes|bar1|glove)\.png$/.test(path))
          media[path] = 'image/png'
        if (req.method === 'GET' && media[path]) {
          res.setHeader('Content-Type', media[path])
          return res.end(await readFile(new URL('./public' + path, import.meta.url)))
        }
        check(
          req.method === 'GET' && /^\/(index\.html|style\.css|(?:art|audio|crt|game|guests)\.js)?$/.test(path),
          404,
          'Not found',
        )
        const file = path === '/' ? '/index.html' : path
        const data = await readFile(new URL('./public' + file, import.meta.url))
        res.setHeader(
          'Content-Type',
          file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html',
        )
        return res.end(data)
      }
      let body = {}
      if (req.method === 'POST') {
        check(req.headers.origin === (origin || 'http://' + req.headers.host), 403)
        check(req.headers['content-type']?.split(';')[0] === 'application/json')
        let raw = ''
        for await (const chunk of req.setEncoding('utf8')) {
          raw += chunk
          check(raw.length <= 8192, 413)
        }
        try {
          body = JSON.parse(raw)
        } catch {
          check(false)
        }
        check(body && typeof body === 'object' && !Array.isArray(body))
      }
      const now = Date.now()
      const sid = req.headers.cookie?.match(/(?:^|; *)hof=([a-f0-9]{64})(?:;|$)/)?.[1] || ''
      const session = query('SELECT player FROM sessions WHERE sid=? AND expires>?').get(sid, now)
      const p = session?.player ? query('SELECT * FROM players WHERE id=?').get(session.player) : null
      const clear = () => query('DELETE FROM sessions WHERE sid=?').run(sid)
      function setSession(player, seconds) {
        const key = secret()
        if (session) clear()
        if (seconds) query('INSERT INTO sessions VALUES (?,?,?)').run(key, player, now + seconds * 1000)
        pruneSessions(now, !seconds && p && !p.subject)
        res.setHeader(
          'Set-Cookie',
          'hof=' +
            key +
            '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
            seconds +
            (origin?.startsWith('https:') ? '; Secure' : ''),
        )
        return key
      }
      const route = req.method + ' ' + path
      if (route === 'GET /api/board') return json(board())
      if (route === 'GET /api/state') {
        const visitor = !p && (session ? sid : setSession(null, 600))
        const nonce = clientId && visitor ? visitor : undefined
        return json({
          player: profile(p),
          marker: p ? digest(sid) : undefined,
          levels,
          factions,
          clientId,
          nonce,
        })
      }
      check(req.method === 'POST', 405)
      const key = p?.subject ? 'player-' + p.id : session ? sid : req.socket.remoteAddress
      const window = Math.floor(now / 10000)
      if (limitWindow !== window) {
        limits.clear()
        limitWindow = window
      }
      const count = (limits.get(key) || 0) + 1
      limits.set(key, count)
      check(count <= 80, 429, 'Slow down for a few seconds.')
      if (p) check(body.marker === digest(sid), 401, 'Session changed. Reload to continue.')
      if (path === '/api/logout') {
        setSession(null, 0)
        return json({})
      }
      if (path === '/api/practice' || path === '/api/login') {
        check(!p, 409, 'Already signed in.')
        let subject = null
        if (path === '/api/login') {
          check(clientId && session && typeof body.credential === 'string', 401, 'Sign in again.')
          const claims = await verify(body.credential, clientId).catch(() => null)
          check(
            claims && claims.nonce === sid && typeof claims.sub === 'string' && claims.sub && clear().changes,
            401,
            'Sign in again.',
          )
          subject = claims.sub
        }
        let player = query('SELECT * FROM players WHERE subject=?').get(subject)
        if (!player)
          player = query('INSERT INTO players(subject,puzzles) VALUES (?,?) RETURNING *').get(
            subject,
            JSON.stringify(puzzles()),
          )
        const marker = digest(setSession(player.id, 2592000))
        return json({ player: profile(player), marker })
      }
      check(p, 401, 'Session expired. Sign in again.')
      if (path === '/api/profile') {
        const { alias, faction } = body
        check(p.subject && !p.alias, 409, 'Profile already set.')
        check(typeof alias === 'string' && /^[A-Za-z0-9_]{3,16}$/.test(alias) && factions.includes(faction))
        check(!query('SELECT id FROM players WHERE alias=?').get(alias), 409, 'Alias taken. Try another.')
        const updated = query('UPDATE players SET alias=?,faction=? WHERE id=? RETURNING *').get(
          alias,
          faction,
          p.id,
        )
        return json({ player: profile(updated) })
      }
      const reset = path === '/api/reset'
      check(reset || path === '/api/play', 404)
      check(!p.subject || (!reset && p.alias), 403)
      db.exec('BEGIN IMMEDIATE')
      let result
      try {
        if (reset) {
          query('DELETE FROM tokens WHERE player=?').run(p.id)
          query('DELETE FROM receipts WHERE player=?').run(p.id)
          const updated = query('UPDATE players SET balance=1000 WHERE id=? RETURNING *').get(p.id)
          // Rotate the session so commands from an older tab cannot debit the new run.
          result = { marker: digest(setSession(p.id, 2592000)), player: profile(updated) }
        } else result = play(p, body)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      return json(result)
    } catch (error) {
      if (!error.status) console.error('Server error', error.code)
      json({ error: error.status ? error.message : 'Server unavailable.' }, error.status || 500)
    }
  })
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 4173)
  const db = new DatabaseSync(process.env.DB_PATH || 'casino.sqlite')
  createServer({ db, clientId: process.env.GOOGLE_CLIENT_ID, origin: process.env.APP_ORIGIN }).listen(
    port,
    '127.0.0.1',
    () => console.log('House of Flags · http://localhost:' + port),
  )
}
