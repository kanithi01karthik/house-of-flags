# House of Flags · Game development bible

**Living game design document** · GDGC Winterfest · Browser · Work in progress

A player walks into a casino where a paid spin can never land three sevens. The way to beat the house is to read the machine’s records, reconstruct a six-letter sequence and tell the cabinet what to do. Every solved puzzle makes **777** happen on purpose.

| Start here | What it covers |
| --- | --- |
| [Gameplay and economy](gameplay.md) | Challenge sheets, progression, spin probabilities, wallet examples and rankings |
| [World and presentation](world.md) | Tower layout, guest voices, dialogue, controls, visual language and audio |
| [Development and playtesting](development.md) | Code map, saves, recovery, change checklist and acceptance tests |
| [Run the game](../README.md#play-locally) | Local setup, offline practice and ranked configuration |

## The player experience

**Audience.** Festival visitors who enjoy deduction and capture-the-flag puzzles. The terminal teaches the commands. The challenge comes from following a changing state, comparing timelines or reconciling contradictory evidence.

**Objective.** Collect Wild, Echo, Crown and Star. The fourth token opens the results view. A player’s remaining credits determine their individual standing, so two players who finish can place differently.

**Rhythm.** A noisy arcade floor gives way to a quiet moment of reasoning at the handheld. A successful solve brings the cabinet to life. Between puzzles, the player can explore the upper floors and meet a different cast on each visit.

<p align="center">
  <img src="../previews/double-down.png" width="49%" alt="The Double Down cabinet and its evidence terminal">
  <img src="../previews/moon-deck.png" width="49%" alt="Orbit speaking to the player on the Moon Deck">
</p>

## Design pillars

| Pillar | How to tell whether it works |
| --- | --- |
| Reward deduction | A player can derive exactly one solution from the two evidence files, without guessing or reading the source. |
| Keep failure playable | At zero credits, a player can still investigate, submit a code and earn the full jackpot. |
| Make every credit legible | Before committing, the player knows the cost. Afterward, the wallet and reels agree. Retrying a lost response cannot charge twice. |
| Give the player room to wander | Conversations and stairs are free. Players can return to the puzzles without losing progress. |
| Keep feedback accessible | A player can finish with sound and motion off, using either keyboard or touch. |

## Core loop

1. **Choose a target.** Start with 1,000 credits. Approach any available cabinet on 1F.
2. **Investigate.** Read the objective and two files. Use free hints or inspect the records again.
3. **Commit.** Enter the cabinet verb and six letters. A rejected code leaves the cabinet open for another try.
4. **Collect.** On success, the machine lands three sevens, awards credits and stamps a token. Only the Vault has a second stage.
5. **Return.** Pick another cabinet, explore the tower or view standings. After all four tokens, the player can revisit the floor.

## Scope and upkeep

The current build has **three floors, three cabinets, four challenges and eight possible guests**. The tower layout is provisional while the new map is being drawn. The floor guide describes the playable version.

Keep this overview short. When a rule changes, update its chapter and the matching test in the same change. Label proposed content separately from playable behavior. Put installation and hosting instructions in the [project README](../README.md).
