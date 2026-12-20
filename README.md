# House of Flags

![Work in progress](https://img.shields.io/badge/status-WIP-f4b942) ![Node.js 24.17+](https://img.shields.io/badge/Node.js-24.17%2B-38754b)

**Three cabinets. Four flags. Zero chance of spinning a jackpot.**

House of Flags is a pixel-art capture-the-flag game for GDGC Winterfest. Walk into a casino with 1,000 fictional credits, inspect the evidence on a handheld terminal, and work out the six-letter code that makes each machine pay out. Collect all four tokens to finish the run.

<p align="center">
  <img src="previews/double-down.png" width="49%" alt="Double Down cabinet with a handheld terminal showing two evidence files">
  <img src="previews/moon-deck.png" width="49%" alt="A conversation with Orbit against the Moon Deck skyline">
</p>

## Play locally

Use **Node.js 24.17 or later** and npm.

```sh
git clone https://github.com/kanithi01karthik/house-of-flags.git
cd house-of-flags
npm ci
npm start
```

Open [localhost:4173](http://localhost:4173) and choose **Play practice**. No account is required. The server saves progress in SQLite.

For **offline practice**, run `node standalone.mjs` and open the generated `house-of-flags.html` in a browser. It bundles the artwork, sounds and one set of puzzles. Saves depend on local storage support for files. Ranked play requires the server.

## Your first flag

1. On the first floor, approach **Lucky 7** and press **E**. On a touchscreen, tap the cabinet or use the pad and **A**.
2. Enter `read active` and `read catalog`. Use `hint` if you need a starting point. Reading files, `list`, `help` and hints are free.
3. Trace the reel and enter `splice` followed by a space and your six letters. A correct code triggers a free **777**, pays the jackpot and awards a token.

| Cabinet | Puzzle | Command | Spin or miss | Jackpot |
| --- | --- | --- | ---: | ---: |
| Lucky 7 | Trace a reel with a changing stride | `splice` | 25 | 1,000 |
| Double Down | Reconcile two clocks and recover ticket order | `echo` | 50 | 2,000 |
| The Vault I | Resolve nested permissions | `equip` | 75 | 3,000 |
| The Vault II | Find the false report on a carousel | `swap` | 100 | 4,000 |

The Vault opens its second challenge after the first pays out. Wrong codes cost up to the displayed amount. You can keep solving at zero. If a command times out, use **Retry** to recover the original result without a second charge.

Paid spins can land triples of cherries (12%, 2×), bells (6%, 4×) or bars (3%, 8×). Multipliers include the spin cost. Mixed symbols pay nothing (79%). Only solving a challenge awards a token. Credits have no cash value.

## Explore the tower

All three machines are on **1F**. Follow the carpet arrows to the lower halls or take the stairs to **Blue Note** and **Moon Deck**. Six of eight guests appear on each visit. Talking and travelling are free.

| Action | Controls |
| --- | --- |
| Walk | WASD, arrow keys or touch pad |
| Use a machine, stairs or guest | E, touch A or tap the target |
| Walk to an available machine | Connect |
| Choose a dialogue response | Arrows and Enter, or tap |
| Navigate controls | Tab, Shift+Tab, Enter or Space |
| Return to the floor | Escape or the back button |

Mouse clicks work on menus and surrounding controls. Use keyboard, touch or stylus for the floor and cabinet. Motion follows your device preference until you change it. Sound starts when enabled.

## Ranked play

Practice runs stay off both leaderboards. Ranked players sign in with Google and choose a public alias and permanent faction. Individual rank uses the current balance. Each faction scores the sum of its members’ balances minus their starting credits. Ties share rank.

Create a [Google Identity Services web client](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), register `http://localhost:4173` as an authorized JavaScript origin and set `GOOGLE_CLIENT_ID` before starting the server.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | Local HTTP port |
| `DB_PATH` | `casino.sqlite` | Persistent save file |
| `GOOGLE_CLIENT_ID` | Unset | Enables ranked sign-in |
| `APP_ORIGIN` | Local HTTP origin | Exact public HTTPS origin without a trailing slash |

The server listens on loopback. For an event, use an HTTPS reverse proxy, register the public origin with Google and keep SQLite on persistent storage outside `public/`. This project is a work in progress. Test sign-in, backups, device support and expected traffic before hosting an event. The source and test suite contain puzzle solutions.

## Development

Start with the [game development bible](bible/README.md) for the core loop, puzzle rules, floor layouts, guest voices and playtest checklist.

The browser uses Canvas 2D, an optional WebGL CRT effect, Web Audio and native HTML controls. [game.js](game.js) defines the puzzles and payouts. [server.js](server.js) handles sessions, saves and rankings. [public/game.js](public/game.js) handles input and the game loop.

Run `npm test` for the game rules, in-memory server, SQLite, movement and reel checks. For the optional simulated playthroughs, run the following from the project root.

```sh
npm install --no-save --package-lock=false jsdom
node checks/play.mjs
MOTION=1 node checks/play.mjs
node standalone.mjs
node checks/standalone.mjs
```

Check both motion settings after UI changes. Rebuild the offline file after changing the client or puzzles.

## Contributors

- [@kanithi01karthik](https://github.com/kanithi01karthik)
- [@quunarc](https://github.com/quunarc)

## Asset credits

- The floor and cabinet use a WebGL port of [pend00’s CC0 CRT shader](https://godotshaders.com/shader/vhs-and-crt-monitor-effect/) from [MrEliptik’s Godot UI collection](https://github.com/MrEliptik/godot_ui_components/blob/main/scenes/balatro/shaders/vhs.gdshader). The [scene preset](https://github.com/MrEliptik/godot_ui_components/blob/main/scenes/balatro/balatro.tscn) gives the screen rounded corners, a curved RGB grille and scanlines without a moving sweep. The port uses each canvas’s native pixel grid. Fine lines and brightness compensation fade at low resolutions. The terminal stays unfiltered, and devices without WebGL retain the 2D display with CSS scanlines.
- [Kenney](https://kenney.nl/assets/kenney-fonts) created KenPixel. The unmodified TTF is distributed under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The local copy came from the Three.js 0.181.2 font examples.
- [Freedesktop Sound Theme](https://sources.debian.org/src/sound-theme-freedesktop/0.7.pristine-2/debian/copyright/#L834) recordings `bell.oga` and `complete.oga` are © Dr. Richard Boulanger et al., [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). These unmodified files play at reduced volume during connection and jackpot events. The synth cues still work without Ogg support.
- Jephed, [Game Between The Lines](https://gamebetweenthelines.com/), created the [character pack](https://gamebetweenthelines.itch.io/top-down-pixel-art-characters) and [casino tileset](https://gamebetweenthelines.itch.io/2d-top-down-pixel-art-tileset-casino). Both ZIP readmes allow commercial and noncommercial game use. The game uses the unmodified player (000) and guests (003, 012, 018, 023, 025, 028, 031 and 037), regular 1024×512 tiles, decorative lights and slot animation sheet 0. The floor and first-person cabinet reuse these sprites. The game tints the original carpet patterns in plum and burgundy and animates the lights during play.
- [Public Void Interactive](https://public-void-interactive.itch.io/pixel-art-slots-symbols) created the six [CC0](https://creativecommons.org/publicdomain/zero/1.0/) slot sprites from PublicVoid_SlotsSprites.zip. Both views use the same 7.png and cherry.png. The animated strips add bar1, bell, grapes and lemon.
- The mirrored gloves use the hand2 bitmap and mask from [X.Org font-cursor-misc](https://xorg.freedesktop.org/releases/individual/font/), glyphs 60 and 61. Its COPYING notice identifies the glyphs as unencumbered. The game colors them cream and dark purple.

Keep the asset credits with redistributed copies.
