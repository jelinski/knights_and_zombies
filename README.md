# Knights & Zombies

[![Vibe coded with Claude Code](https://img.shields.io/badge/vibe_coded_with-Claude_Code-D97757?logo=claude&logoColor=white)](#vibe-coded-with-claude-code)

A turn-based pixel art duel, played in the browser against a friend or against the computer. Both players secretly plan five moves, then watch the plans collide.

**[Play it in your browser](https://jelinski.github.io/knights_and_zombies/)**

<p>
  <img src="docs/screenshot.png" width="49%" alt="The Thief, glowing red with the aura of fury, and the Knight hit each other in the forest">
  <img src="docs/screenshot-cemetery.png" width="49%" alt="The Mage, glowing yellow with the aura of vigor, throws a fireball at the Zombie, glowing blue with the aura of stone">
</p>

## How to play

1. Open the game and press **Play against the computer** or **Play with a friend**.
2. Each player can enter a name, and chooses a fighter. Without a name, the game shows the fighter instead. The choice stays hidden until both have made one. Against the computer, also choose **Easy** or **Normal**.
3. Plan five slots and press **Ready**. Click a slot to take a command out again. On a keyboard, use the number keys, Backspace and Enter.
4. When both are ready, the round plays out. Repeat until somebody drops to 0 HP.

### Playing with a friend

You need two phones, or other devices with a camera. Two QR codes connect them:

1. One of you presses **Play with a friend** and allows the camera. The game shows a code.
2. The other one scans it with the normal camera app of their phone. It is a link that opens the game, which then shows a second code.
3. The first player points their phone at the second code, and both can choose their fighters.

After that you can play as many matches as you like. Closing or reloading the page ends the connection, and then you need new codes.

If it does not work:

- **The phones cannot find each other.** Connect both to the same Wi-Fi, or one to the hotspot of the other. Different networks often work too, but some mobile networks and guest Wi-Fis do not allow direct connections. If a phone asks whether the browser may look for devices in your network, allow it.
- **The camera app cannot read QR codes.** Press **Play with a friend** on that phone too, then **Scan their code**. The game can read the first code as well.

### Rules

- **Slots.** In each slot potions are drunk first, then both fighters move, then poison hurts, then both strike. Moves and strikes are simultaneous, so stepping back in time makes a sword miss, and both fighters can hit each other.
- **Arena.** Six tiles. Fighters cannot pass each other, and if both step on the same tile they bounce off.
- **Energy.** Attacks and blocks cost energy (mana for the Mage). *Forward* gives 1 back and every new round gives 2. There are no cooldowns.
- **The draw.** Before every round, each player draws on their own: a potion, an aura or nothing, each a third of the time. Everything is possible in every round. A button on the main menu switches potions and auras off. In a match with a friend, the setting of the player who invites counts.
- **Potions.** Drinking one takes a slot. You keep a potion until you drink it or draw another one.
  - Healing: restores 3 HP.
  - Rage: your hits deal +2 damage until the end of the round.
  - Stone: hits against you deal 2 less damage until the end of the round.
- **Auras.** An aura makes your fighter glow. It works by itself, only for you and only in this round.
  - Fury: your hits deal +1 damage.
  - Stone: hits against you deal 1 less damage.
  - Vigor: you get 2 extra energy, also above your maximum.
- **Sudden death.** After round 5 both fighters lose 1 HP, after round 6 they lose 2, and so on. If that takes both down, the one with the higher share of HP left wins.
- **Home arena.** Each fighter has one. A fair coin decides whose is used.

## Fighters

| | HP | Energy | Home arena | Style |
|---|---|---|---|---|
| **Knight** | 23 | 5 | Castle | Patient. His shield stops all damage. |
| **Zombie** | 19 | 5 | Cemetery | Poisons, and pulls runaways back. |
| **Mage** | 15 | 5 mana | Library | Attacks from afar, but falls quickly. |
| **Thief** | 16 | 5 | Forest | Fast and free attacks, few HP. |
| **Orc** | 20 | 5 | War camp | Slow, huge hits. Cannot block. |

Everybody can step *Forward* (+1 energy) and *Back* (free). These are the other commands:

| Fighter | Command | Cost | Effect |
|---|---|---|---|
| Knight | Sword | 2 | 3 damage, range 1 |
| | Shield | 1 | Stops all damage |
| | Shield bash | 3 | 3 damage, range 1, ignores block, pushes 1 tile |
| Zombie | Claws | 2 | 2 damage, range 1, then 1 poison damage for 3 slots unless blocked |
| | Arms up | 1 | Stops half of the damage, rounded up |
| | Grab | 2 | 2 damage, range 2, ignores block, pulls 1 tile closer |
| Mage | Staff | 1 | 3 damage, range 1 |
| | Ward | 1 | Stops half of the damage, rounded up |
| | Fireball | 3 | 4 damage, range 2 to 4 |
| Thief | Daggers | 0 | 2 damage, range 1, cannot be sidestepped |
| | Leap back | 2 | Jumps back 2 tiles and avoids every attack |
| | Dash stab | 3 | Dashes up to 2 tiles, then 2 damage, ignores block |
| Orc | Axe smash | 3 | Takes 2 slots. 5 damage, range 2 |
| | Kick | 2 | 1 damage, range 1, pushes 1 tile |

## Sound

Every weapon has its own swing and hit, and every arena and the menu have their own music. In a fight the music stays calm while you plan, and the drums join in when the round plays out.

The speaker button switches between all sound, effects only, and off. The browser remembers the choice. There are no audio files: the game computes all sounds and music itself. Most browsers allow sound only after the first tap or click, so the menu is silent until then.

## Languages

The game is available in English and Polish. It starts in the first of the two that the browser asks for, or else in English. The flags on the main menu switch the language, and the browser remembers the choice. Two players can use different languages in the same match.

All texts are in `js/language/`, one file per language. To add one, copy `en.js`, translate it, add it to `LANGUAGES` in `index.js`, and paint a flag in `js/art/icons.js`. The tests check that no text is missing.

## Development

You need [Node.js](https://nodejs.org) 22.7 or newer.

```sh
git clone https://github.com/jelinski/knights_and_zombies.git
cd knights_and_zombies
npm install
npm start          # development server, opens the game
npm test           # unit tests
npm run balance    # simulated matches, see below
npm run build      # static files in dist/
```

### Publishing

Every push to `main` publishes the game on GitHub Pages. The workflow in [`.github/workflows/static.yml`](.github/workflows/static.yml) builds it and uploads the `dist/` folder.

The content of `dist/` also works on any other web host, in a subfolder too. The game needs `https://` or `localhost`, because browsers do not allow the camera anywhere else.

To try changes on real phones before publishing them, run `npm start -- --server-type https --host 0.0.0.0` and open `https://<address of your computer>:8080` on the phones. They warn about the certificate, because the development server makes its own.

### Project structure

| Path | Content |
|---|---|
| `js/engine/` | The rules as a pure state machine. `characters.js` holds every number, `strategy.js` finds good plans. |
| `js/computer.js` | The computer opponent |
| `js/game.js` | The flow of a match |
| `js/friend.js` | A game with a friend, from the QR codes to the last match |
| `js/net/` | How the players talk to each other. `pairing-code.js` is what the QR codes contain, `webrtc-transport.js` the connection. |
| `js/scene/` | The animated arena, made with [Phaser](https://phaser.io) |
| `js/ui/` | Menus, planner and status bars |
| `js/art/` | All graphics, painted by code |
| `js/language/` | All texts, in English and Polish |
| `js/sound/` | All sound effects and music, computed by code. `music.js` holds the notes. |
| `test/` | Unit tests |

### How two phones find each other

The two browsers are connected directly, with [WebRTC](https://webrtc.org). Usually a server introduces them to each other. Here, the two QR codes do that. Each one contains what the other browser has to know: the fingerprint of an encryption key, a password for this one connection, and the addresses of the device.

- **The camera comes first**, because browsers hide the address of a device until it may use the camera. That is why the game asks for it before it shows the first code.
- **No server sees your moves.** The only outside help is a public STUN server of Google. It tells each browser its own address on the internet, which makes connections between different networks possible.
- **The codes contain your addresses**, so only show them to people you want to play with.
- **Short interruptions are fine.** When the connection breaks, for example because somebody looks at another app, both games try to get it back.

### How two browsers stay in sync

Only decisions travel between the players. Both browsers feed the same decisions and the same random seed to the same deterministic engine and get the same result.

To keep it fair, each side first sends only a hash of its plan. The plan itself follows once both hashes have arrived, so nobody can peek. Every round also includes a checksum of the match, which stops the game if the two sides ever disagree.

### The computer opponent

The computer is a complete second player. It talks to the game through the same messages as a friend would, so it also has to lock in its plan before it gets to see yours. A test replays the same match with different plans for the player and checks that the computer's plan stays the same.

Each round it lets a few dozen plans for both sides play against each other in the real engine, improves the best ones, and then picks with the odds that are hardest to exploit. It therefore does not always answer the same situation in the same way. In simulations it beats a player who only walks up and hits about 70% of the time.

That is the *Normal* level. On *Easy* it plays about every second round without thinking, and the same simple player wins most of the matches.

### Balance

`npm run balance` lets two computer opponents fight every pairing. Run it after changing a number in `js/engine/characters.js`. They are decent but not brilliant, so real matches have the last word.

The fighters should be fair with and without potions and auras. `npm run balance -- 400 plain` leaves them out and plays 400 matches per pairing.

Latest results: win rate of the fighter on the left, 1000 matches per pairing.

With potions and auras, 6.0 rounds on average:

| | Knight | Zombie | Mage | Thief | Orc | Average |
|---|---|---|---|---|---|---|
| **Knight** | 52% | 49% | 55% | 56% | 46% | 52% |
| **Zombie** | 51% | 50% | 43% | 54% | 50% | 50% |
| **Mage** | 45% | 57% | 50% | 44% | 51% | 49% |
| **Thief** | 44% | 46% | 56% | 49% | 50% | 49% |
| **Orc** | 54% | 50% | 49% | 50% | 51% | 51% |

Without them, 5.8 rounds on average:

| | Knight | Zombie | Mage | Thief | Orc | Average |
|---|---|---|---|---|---|---|
| **Knight** | 49% | 41% | 57% | 43% | 52% | 49% |
| **Zombie** | 59% | 50% | 42% | 52% | 57% | 52% |
| **Mage** | 43% | 58% | 51% | 42% | 54% | 49% |
| **Thief** | 57% | 48% | 58% | 50% | 59% | 56% |
| **Orc** | 48% | 43% | 46% | 41% | 49% | 44% |

## Vibe coded with Claude Code

This project was vibe coded with [Claude Code](https://claude.com/claude-code), Anthropic's coding agent. The human behind it did not write a single line of the code.

- **Human:** the idea, the characters, the decisions and the playtesting.
- **Claude Code:** the game code, the rules engine, the computer opponent, the graphics, the music and sounds, the Polish translation, the balancing, the tests and this README.

The project was started from the [HTML5 Boilerplate](https://html5boilerplate.com/) template, and a few of its files are still in use.

## License

[MIT](LICENSE). This covers the code, all graphics, and all music and sounds.

The font [Jersey 20](https://github.com/scfried/soft-type-jersey) is licensed under the [SIL Open Font License](fonts/OFL.txt).

The built game also contains [Phaser](https://github.com/phaserjs/phaser) (MIT), which animates the arena, and [qr](https://github.com/paulmillr/qr) (MIT or Apache 2.0), which draws and reads the QR codes.
