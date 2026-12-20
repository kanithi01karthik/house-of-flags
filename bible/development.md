[Game development bible](README.md) / Development

# Development and playtesting

## Where a change belongs

| Area | Source | Check |
| --- | --- | --- |
| Puzzles, command syntax, paid draws | [Game rules](../game.js) | [Evidence solver](../checks/solve.mjs) and [puzzle tests](../test/puzzles.test.js) |
| Saves, accounts, wallet, standings | [HTTP server and SQLite](../server.js) | [Server tests](../test/game.test.js) |
| Movement, camera, cabinet animation | [Canvas artwork](../public/art.js) and [CRT filter](../public/crt.js) | [Walking tests](../test/walk.test.js) and [reel tests](../test/reels.test.js) |
| Input, terminal, guests and dialogue | [Client](../public/game.js), [cast](../public/guests.js), [markup](../public/index.html) and [styles](../public/style.css) | [Browser simulation](../checks/play.mjs) |
| Single-file practice | [Standalone builder](../standalone.mjs) | [Offline playthrough](../checks/standalone.mjs) |

## Follow one command

1. The player submits a command. The client keeps its text, level and request ID until the outcome is known.
2. The server checks the session, command shape and level availability. It looks for an existing receipt before applying a new change.
3. The rules evaluate the command against the saved puzzle and current balance. A paid spin draws a line once. A solved puzzle grants the stage’s token.
4. The server commits the wallet change, any new token and the receipt together. The client renders the confirmed result.
5. If a reply goes missing, Retry resends the original command and ID. The receipt returns the original outcome with the current wallet. Reusing that ID for a different command is rejected.

**Recovery example.** A 25-credit spin lands three cherries. The reply is lost. Starting from 1,000, the confirmed balance after Retry must be 1,025. The player still owns zero tokens and the original line is unchanged.

## Save boundaries

| Mode | Puzzle and progress lifetime | Ranking |
| --- | --- | --- |
| Ranked | Server-side puzzle set, balance, faction and tokens persist across sign-out. Sign back in with the same Google account to resume. | Individual and faction |
| Server practice | An anonymous session owns the save. Reset restores the wallet, clears tokens and receipts, and rotates the session. Leaving ends the run. | Excluded |
| Offline practice | The build embeds a puzzle set. The browser saves progress locally when allowed. Rebuilding can change the evidence. | Excluded |

Position, guest selection and open conversations are temporary. The server supplies ranked outcomes. Offline progress cannot be imported. Keep test accounts, databases and credentials out of public assets.

## Making changes

- **Puzzle.** Write the deduction in plain language first. Identify the two files, the operation, a tempting mistake and a hint. Generate variants and solve them from visible evidence only. Preserve saved variants or explicitly handle older saves when the format changes.
- **Map.** Check the manual path, automatic approach and the hit targets after scrolling and rotation. Keep a route back from every room. See the [map handoff](world.md#map-handoff).
- **Guest.** Match the [voice guide](world.md#cast-and-dialogue). Check the longest line on a narrow phone, consecutive interactions, keyboard focus and reduced motion.
- **Media or browser module.** Check the server’s static file list and the standalone builder. Preserve asset attribution. Verify both the networked game and the rebuilt HTML.

## Playtest checklist

Start with the [development commands](../README.md#development). The simulated playthroughs exercise interactions. Use a browser for the visual and physical input checks.

- [ ] Solve all four stages from their evidence. Verify the Vault’s second stage stays locked until the first pays out.
- [ ] Try a syntax error, a wrong six-letter answer, an unaffordable spin and a correct answer at zero credits. Check the wallet after each.
- [ ] Drop a paid response, leave the cabinet, reconnect and retry. Check one draw, one wallet change and no token.
- [ ] Traverse every floor and both side rooms. Return with Connect, speak to a guest, try both stair locations and resize mid-walk.
- [ ] Complete a cabinet using keyboard alone and again with touch. Check motion on and off, muted audio and the 2D fallback.
- [ ] Reload offline practice, then reset it. Confirm a ranked save remains unchanged.
- [ ] Before a live event, verify Google sign-in on two devices, shared standings, expected traffic and restoring a database backup.

The source includes an automated solver. Treat the public puzzles as practice material when planning a competition that requires unseen challenges.
