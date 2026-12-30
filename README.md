# Knights & Zombies

A turn-based pixel art duel for two friends, played in the browser. Both players secretly plan five moves, then watch the plans collide. There is no computer opponent: you always play against a human.

![The Thief attacks the Knight in the forest](docs/screenshot.png)

> **Status:** the game is playable in two windows of the same browser. Pairing two phones with QR codes over WebRTC is the next step, see [Roadmap](#roadmap).

## How to play

1. Open the game and press **Open the player 2 window**.
2. Each player chooses a fighter. The choice stays hidden until both have made one.
3. Plan five slots and press **Ready**. Click a slot to take a command out again. On a keyboard, use the number keys, Backspace and Enter.
4. When both are ready, the round plays out. Repeat until somebody drops to 0 HP.

### Rules

- **Slots.** In each slot potions are drunk first, then both fighters move, then poison hurts, then both strike. Moves and strikes are simultaneous, so stepping back in time makes a sword miss, and both fighters can hit each other.
- **Arena.** Six tiles. Fighters cannot pass each other, and if both step on the same tile they bounce off.
- **Energy.** Attacks and blocks cost energy (mana for the Mage). *Forward* gives 1 back and every new round gives 2. There are no cooldowns.
- **Potions.** Everybody starts with one random potion. Drinking it takes a slot.
  - Healing: restores 3 HP.
  - Rage: your hits deal +2 damage until the end of the round.
  - Stone: hits against you deal 2 less damage until the end of the round.
- **Auras.** From round 2 on, each round has a random aura that affects both fighters.
  - Fury: all hits deal +1 damage.
  - Stone: all hits deal 1 less damage.
  - Vigor: both start the round with 2 extra energy.
- **Sudden death.** After round 5 both fighters lose 1 HP, after round 6 they lose 2, and so on. If that takes both down, the one with the higher share of HP left wins.
- **Home arena.** Each fighter has one. A fair coin decides whose is used.

## Fighters

| | HP | Energy | Home arena | Style |
|---|---|---|---|---|
| **Knight** | 22 | 5 | Castle | Patient. His shield stops all damage. |
| **Zombie** | 20 | 5 | Cemetery | Poisons, and pulls runaways back. |
| **Mage** | 18 | 6 mana | Library | Attacks from afar, weak up close. |
| **Thief** | 13 | 5 | Forest | Fast and free attacks, very few HP. |
| **Orc** | 20 | 5 | War camp | Slow, huge hits. Cannot block. |

Everybody can step *Forward* (+1 energy) and *Back* (free). These are the other commands:

| Fighter | Command | Cost | Effect |
|---|---|---|---|
| Knight | Sword | 2 | 4 damage, range 1 |
| | Shield | 1 | Stops all damage |
| | Shield bash | 2 | 3 damage, range 1, ignores block, pushes 1 tile |
| Zombie | Claws | 2 | 2 damage, range 1, then 1 poison damage for 3 slots unless blocked |
| | Arms up | 1 | Stops half of the damage |
| | Grab | 2 | 2 damage, range 2, ignores block, pulls 1 tile closer |
| Mage | Staff | 1 | 2 damage, range 1, pushes 1 tile |
| | Ward | 1 | Stops half of the damage |
| | Fireball | 3 | 4 damage, range 2 to 4 |
| Thief | Daggers | 0 | 2 damage, range 1, cannot be sidestepped |
| | Leap back | 2 | Jumps back 2 tiles and avoids every attack |
| | Dash stab | 2 | Dashes up to 2 tiles, then 3 damage, ignores block |
| Orc | Axe smash | 3 | Takes 2 slots. 5 damage, range 2, block stops only half |
| | Kick | 2 | 1 damage, range 1, pushes 1 tile |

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

The content of `dist/` can be hosted anywhere, including a subfolder such as GitHub Pages uses. The game needs `https://` or `localhost`.

### Project structure

| Path | Content |
|---|---|
| `js/engine/` | The rules as a pure state machine. `characters.js` holds every number. |
| `js/net/` | How the players talk to each other |
| `js/game.js` | The flow of a match |
| `js/scene/` | The animated arena, made with [Phaser](https://phaser.io) |
| `js/ui/` | Menus, planner and status bars |
| `js/art/` | All graphics, painted by code |
| `test/` | Unit tests |

### How two browsers stay in sync

Only decisions travel between the players. Both browsers feed the same decisions and the same random seed to the same deterministic engine and get the same result.

To keep it fair, each side first sends only a hash of its plan. The plan itself follows once both hashes have arrived, so nobody can peek. Every round also includes a checksum of the match, which stops the game if the two sides ever disagree.

### Balance

`npm run balance` lets simulated players fight every pairing with the real engine. Run it after changing a number in `js/engine/characters.js`. The simulated players are decent but not brilliant, so real matches have the last word.

Latest result: win rate of the fighter on the left, 1000 matches per pairing, 6.5 rounds on average.

| | Knight | Zombie | Mage | Thief | Orc | Average |
|---|---|---|---|---|---|---|
| **Knight** | 50% | 55% | 39% | 70% | 29% | 48% |
| **Zombie** | 45% | 48% | 38% | 56% | 43% | 46% |
| **Mage** | 61% | 62% | 51% | 24% | 66% | 53% |
| **Thief** | 30% | 44% | 76% | 49% | 48% | 50% |
| **Orc** | 71% | 57% | 34% | 52% | 49% | 53% |

## Roadmap

- Replace the player 2 window with a WebRTC connection between two devices, paired by scanning QR codes. This only needs a new transport next to `js/net/broadcast-transport.js`.
- Publish the game on GitHub Pages.

## License

[MIT](LICENSE). This covers the code and all graphics.

The font [Jersey 20](https://github.com/scfried/soft-type-jersey) is licensed under the [SIL Open Font License](fonts/OFL.txt).
