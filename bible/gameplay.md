[Game development bible](README.md) / Gameplay

# Gameplay and economy

## Progression

Lucky 7, Double Down and the first Vault stage are available immediately. Only the Vault has a prerequisite. Clearing it once changes the same physical cabinet to Vault II. A collected stage cannot pay again in that run.

| Stage | Evidence | Submit | Token | Spin or miss | Jackpot |
| --- | --- | --- | --- | ---: | ---: |
| Lucky 7 | `active`, `catalog` | `splice` | Wild | 25 | 1,000 |
| Double Down | `retired`, `history` | `echo` | Echo | 50 | 2,000 |
| The Vault I | `rules`, `badges` | `equip` | Crown | 75 | 3,000 |
| The Vault II | `sealed`, `delivery` | `swap` | Star | 100 | 4,000 |

The free commands are `help`, `list`, `read <file>` and `hint`. The answer command takes a verb, a space and six consecutive letters. Case and surrounding whitespace are ignored. Malformed commands are free. A valid but incorrect code costs the lesser of the listed price and the wallet balance.

## Challenge sheets

These notes describe the solution methods. The [evidence solver](../checks/solve.mjs) independently reconstructs answers from the text shown to the player.

### Lucky 7 · Trace a changing state

Draw a ring of ten pads from the unordered, bidirectional links. The starting pad and its first neighbor establish direction. Move the current stride, record the landing letter, add the landing gear and keep the last digit. Flip direction if that landing is marked. Repeat for six landings.

**Playtest question.** Can a player tell that crossing a marked pad has no effect unless they land on it?

### Double Down · Reconstruct a timeline

Two clocks count from different starting readings and wrap after 99. Convert both tapes to elapsed ticks. For each ticket, take its final spin strictly before retirement. Retain sevens and order the six ticket letters by spin time.

**Boundary case.** A spin at the exact closing tick is already too late. Sorting by retirement time can produce a convincing wrong answer.

### The Vault I · Resolve permissions

Each badge combines two groups. Each group inherits grants from two roles and carries a denial. Collect all grants, remove everything denied by either group, then match the resulting permission set to each lock in order.

**Boundary case.** A badge with one extra permission fails an exact match. A second grant cannot undo a denial.

### The Vault II · Find inconsistent evidence

Place eight crates around slots 0 through 7. One known crate anchors slot 0. Each report gives a clockwise offset between two crates. Exactly one report is false. Reconstruct a placement that satisfies the other eleven and read the six requested slots in order.

**Verification.** The solver fixes the anchor and checks all 5,040 remaining arrangements. Exactly one must satisfy the one-false-report rule.

## Paid spins

Paid spins are optional. A player needs the full stake to spin. A refused spin leaves the wallet and visible reels unchanged. Ambient reel movement is free.

| Outcome | Chance | Gross payout | Net change on a 50-credit spin |
| --- | ---: | ---: | ---: |
| Mixed symbols | 79% | 0× | −50 |
| Three cherries | 12% | 2× | +50 |
| Three bells | 6% | 4× | +150 |
| Three bars | 3% | 8× | +350 |
| Three sevens | 0% | Puzzle only | Unavailable |

The gross return averages **72%** of the stake across repeated spins. Each prize tier contributes 24 percentage points. An individual spin can still increase the balance. A successful puzzle costs nothing and adds its entire jackpot.

## Worked run

A player starts at 1,000. Three bells on Double Down cost 50 and pay 200, leaving 1,150. A wrong Lucky 7 answer takes 25, leaving 1,125. Solving Lucky 7 adds 1,000 and Wild. The wallet now shows **2,125**. A retry of that same successful request adds nothing further.

A player who solves all four stages without spending finishes at **11,000**. Paid prizes can lift the score above that figure. Credits have no cash value.

## Competition

Ranked players choose a unique public alias and a permanent faction from Hearts, Clubs, Diamonds and Spades. Individual standings use current credits. A faction’s score is the sum of its members’ balances after subtracting 1,000 per member. A new member contributes zero. Two members holding 2,125 and 800 contribute **925** together. Equal scores share rank. Practice never enters either board.

[Rules and generators](../game.js) · [Wallet and standings](../server.js) · [Puzzle tests](../test/puzzles.test.js)
