[Game development bible](README.md) / World and presentation

# World and presentation

## The casino tower

The building is a place to explore between deductions. All three playable cabinets stay together on the first floor. The upper floors give players a change of pace without changing the wallet or puzzle state.

| Floor | Upper hall | Passage | Lower left | Lower right |
| --- | --- | --- | --- | --- |
| 1F · House of Flags | Burgundy runner, marquee, three cabinets | Center | Cash Office | Cloakroom |
| 2F · Blue Note | Blue carpet, curved bar, animated equalizer | Left of center | Green Room | Piano Bar |
| 3F · Moon Deck | Violet carpet, moonlit skyline, terrace plants | Right of center | Sky Garden | Lookout |

### First-floor layout

This sketch shows connections and relative positions. The camera follows the player vertically when the hall extends below the viewport.

```text
       Lucky 7       Double Down       The Vault
          │               │                │
          └──────── Upper hall ────────────┴── Stairs
                          │
                   Carpet arrows
                          │
     Cash Office ─── Lower hall ─── Cloakroom
                          │
                        Stairs
```

The upper-right stairs and lower stairs open the same floor picker. Arrival places the player in the destination’s upper hall. **Connect** routes around the divider when returning from the lower hall on 1F. Upstairs, the corresponding button returns the player to 1F.

### Map handoff

For a new drawing, mark the spawn, walkable openings, blocked walls, cabinet approach points, stair landings and guest paths. Check the route from each lower room to every cabinet. Keep the nameplate, prompt and touch target aligned with the art as the camera scrolls. A portrait screen must still expose every destination.

## Cast and dialogue

Six guests appear per page load, two per floor. The selection stays stable while changing floors. Each guest has three lines. **Keep talking** selects another line and avoids an immediate repeat. **Say goodbye** or Escape returns control to the player.

| Guest | Voice | Writing cue |
| --- | --- | --- |
| Dev | Off-duty accountant | Treat a losing streak as a bookkeeping dispute. |
| Pip | Superstitious regular | Give an ordinary object a very specific power over luck. |
| Kit | Paranoid stagehand | Spot a tiny backstage detail and suspect a plot. |
| June | Starry-eyed visitor | Find wonder in the carpet, lights or skyline. |
| Rook | Competitive magician | Make a grand claim, then let a small failure slip out. |
| Sol | Laid-back drummer | Hear music in the timing of the reels. |
| Vera | Retired detective | Notice a contradiction and leave the conclusion to the player. |
| Orbit | Tourist from Saturn | Treat gravity and the single moon as local curiosities. |

Keep lines short enough for the bottom panel. A guest can suggest a way to think, but every puzzle must remain solvable if the relevant guest never appears. The portrait, name and role identify the speaker. The line appears in short steps, with choices below it. Reduced motion shows the whole line immediately.

## Interaction and feedback

| State | What the player sees or hears | What the player can do |
| --- | --- | --- |
| Exploring | Scrolling reels, walking sprites and guest speech bubbles | Walk, inspect the floor, talk or travel |
| In range | A nameplate and E or A prompt at an available cabinet | Interact or step away |
| Connected | A close-up of the cabinet, balance, cost, jackpot and handheld | Read evidence, type a command, spin or go back |
| Paid draw | Three reels settle from left to right. The transcript gives the result and credit change. | Review the result and continue the puzzle |
| Unconfirmed command | The balance becomes an ellipsis and Retry appears | Retry or return to the same cabinet later in the session |
| Jackpot | Three sevens, a token stamp, payout and explanation | Collect and return, or view results after the fourth token |

Use WASD or arrows to walk and **E** to interact. Touch uses a directional pad, **A**, direct taps and a virtual terminal keyboard. Keyboard users can reach controls with Tab, navigate choices with arrows and activate with Enter. Mouse activation is available on surrounding menus. Cabinet approach uses a 24-pixel radius in game coordinates. Guests and stairs use 22 pixels.

## Visual and sound direction

- **Floor.** Preserve crisp pixel edges, warm gold signs and dark patterned carpet. Leave the wall visible behind the cabinets. Gold draws attention to available actions and mint highlights interactive feedback.
- **Handheld.** Keep readable monospace text, a scrollable transcript and a reachable prompt. Apply the CRT effect only to scene artwork. The terminal and dialogue remain clear with or without WebGL.
- **Motion.** Animate entry, interaction, feedback and exit. With reduced motion, present the same state immediately. A completed animation never determines the outcome of a command.
- **Sound.** The player opts into a looping bass and chord pattern. Distinct cues mark connection, spin, rejection and jackpot. Include text for every outcome so muted play is complete.

[Floor rendering](../public/art.js) · [Guest lines](../public/guests.js) · [Sound](../public/audio.js) · [Asset credits](../README.md#asset-credits)
