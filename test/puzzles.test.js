import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, puzzles, interpret } from '../game.js'
import { solve } from '../checks/solve.mjs'

test('fresh evidence independently determines each six-letter code', async () => {
  for (let run = 0; run < 32; run++) {
    for (const [i, puzzle] of puzzles().entries()) {
      const level = levels[i]
      const submit = (command) => interpret(level, puzzle, command, 1000)
      const solution = await solve(i, (cmd) => submit(cmd).text)
      assert.ok(submit('  ' + solution.toLowerCase() + '  ').win)
      assert.ok(submit(level.verb + ' ZZZZZZ').miss)
      for (const suffix of [' A12', ' AAAAA', ' AAAAAAA', ' ABC123', ' ABC DEF', ' ABCDEF X'])
        assert.equal(submit(level.verb + suffix).delta, undefined)
      for (const cmd of ['help', 'hint', 'list', ...level.files.map((file) => 'read ' + file)])
        assert.ok(!submit(cmd).text.includes(puzzle.answer))
    }
  }
})

test('all 100 spin outcomes pay the advertised odds and exclude the jackpot', () => {
  for (const level of levels) {
    const counts = new Map()
    for (let roll = 0; roll < 100; roll++) {
      const spin = interpret(level, null, 'spin', level.cost, (limit) => roll % limit)
      const multiplier = spin.payout / level.cost
      counts.set(multiplier, (counts.get(multiplier) ?? 0) + 1)
      assert.ok(spin.spin && !spin.win)
      assert.equal(spin.delta, spin.payout - level.cost)
      if (multiplier) assert.deepEqual(spin.symbols, Array(3).fill({ 2: 'cherry', 4: 'bell', 8: 'bar' }[multiplier]))
      else assert.ok(new Set(spin.symbols).size > 1)
    }
    assert.deepEqual(Object.fromEntries(counts), { 0: 79, 2: 12, 4: 6, 8: 3 })
  }
})
