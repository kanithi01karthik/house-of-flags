import { readFile, writeFile } from 'node:fs/promises'
import { puzzles, levels, factions, interpret, prizes } from './game.js'

const read = (name) => readFile('public/' + name, 'utf8')
function practiceStore(rules, variant, teams, play) {
  const key = 'hof-practice'
  let player, snapshot
  try {
    snapshot = localStorage.getItem(key)
    player = JSON.parse(snapshot)
  } catch {}
  function persist() {
    try {
      if (player) localStorage.setItem(key, JSON.stringify(player))
      else localStorage.removeItem(key)
      snapshot = localStorage.getItem(key)
    } catch {
      document.getElementById('status').textContent =
        'Storage unavailable. This practice save lasts until you close the tab.'
    }
  }
  return async function (route, data) {
    if (route === 'state') return { levels: rules, factions: teams, player }
    if (route === 'board') return { factions: [], players: [] }
    if (snapshot !== undefined && localStorage.getItem(key) !== snapshot) {
      throw Object.assign(new Error('Practice changed in another tab. Reload to resume.'), { status: 409 })
    }
    if (route === 'logout') {
      player = null
      persist()
      return {}
    }
    if (route === 'practice' || route === 'reset') {
      player = { balance: 1000, tokens: [], practice: true }
      persist()
      return { player }
    }
    const { level, command } = data
    if (player.tokens.includes(level) || (level === 3 && !player.tokens.includes(2)))
      throw Error('Level closed')
    const result = play(rules[level], variant[level], command, player.balance)
    if (result.delta !== undefined) {
      player.balance += result.delta
      if (result.win) player.tokens.push(level)
      persist()
    }
    return { ...result, player }
  }
}
const modules = await Promise.all(['art.js', 'audio.js', 'crt.js', 'guests.js', 'game.js'].map(read))
const code = modules
  .join('\n')
  .replace(/^import .*$/gm, '')
  .replace(/^export /gm, '')
const script = `
const prizes = ${JSON.stringify(prizes)}
const randomInt = (limit) => Math.floor(Math.random() * limit)
const practiceAPI=(${practiceStore})(${JSON.stringify(levels)},${JSON.stringify(puzzles())},${JSON.stringify(factions)},${interpret})
${code}`
const styles = await read('style.css')
let html = (await read('index.html'))
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + styles + '</style>')
  .replace(/<script type="module"[^>]+><\/script>/, () => '<script>\n' + script + '\n</script>')
  .replace('id="ranked"', 'id="ranked" hidden')
  .replace('id="scores"', 'id="scores" hidden')
  .replace('WINTERFEST / LIVE STANDINGS', 'WINTERFEST / PRACTICE')
  .replace('<h3>Factions', '<h3 hidden>Factions')
  .replace('<h3>All players', '<h3 hidden>All players')
  .replace('id="players"', 'id="players" hidden')
for (const [file, type] of [
  ['kenpixel.ttf', 'font/ttf'],
  ['bell.oga', 'audio/ogg'],
  ['complete.oga', 'audio/ogg'],
]) {
  const bytes = await readFile('public/' + file)
  html = html.replaceAll('/' + file, 'data:' + type + ';base64,' + bytes.toString('base64'))
}
for (const path of new Set(html.match(/\/art\/[a-z0-9]+\.png/g))) {
  const bytes = await readFile('public' + path)
  html = html.replaceAll(path, 'data:image/png;base64,' + bytes.toString('base64'))
}
await writeFile('house-of-flags.html', html)
