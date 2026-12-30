/**
 * All fighters, commands, potions and auras, described as plain data.
 * This file is the single source of truth for the numbers: the engine, the UI
 * texts and the balance script all read from here. Names and descriptions are in
 * js/language/.
 *
 * Command fields:
 *   kind       'move' | 'attack' | 'block' | 'dodge' | 'potion'
 *   cost       energy spent; a negative cost gives energy back
 *   slots      how many of the 5 slots in a round the command occupies
 *   step       tiles moved before the command takes effect (negative = back)
 *   range      furthest tile an attack reaches, minRange the closest one
 *   poison     poison ticks (1 damage per slot) applied by an unblocked hit
 *   push       tiles the target is moved: positive = away, negative = closer
 *   pierce     ignores block
 *   quick      also hits a target that was in range before anyone moved
 *   reduction  share of the damage a block absorbs (1 = everything)
 */

const forward = {
  id: 'forward', kind: 'move', icon: 'forward', cost: -1, slots: 1, step: 1,
};
const back = {
  id: 'back', kind: 'move', icon: 'back', cost: 0, slots: 1, step: -1,
};

export const POTION_COMMAND = {
  id: 'potion', kind: 'potion', icon: 'potion', cost: 0, slots: 1,
};

export const CHARACTERS = {
  knight: {
    id: 'knight',
    resource: 'energy',
    hp: 23,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', kind: 'attack', icon: 'sword', cost: 2, slots: 1, range: 1, damage: 3 },
      { id: 'block', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 1 },
      { id: 'special', kind: 'attack', icon: 'bash', cost: 3, slots: 1, range: 1, damage: 3, pierce: true, push: 1 },
    ],
  },
  zombie: {
    id: 'zombie',
    resource: 'energy',
    hp: 19,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', kind: 'attack', icon: 'claw', cost: 2, slots: 1, range: 1, damage: 2, poison: 3 },
      { id: 'block', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 0.5 },
      { id: 'special', kind: 'attack', icon: 'grab', cost: 2, slots: 1, range: 2, damage: 2, pierce: true, push: -1 },
    ],
  },
  mage: {
    id: 'mage',
    resource: 'mana',
    hp: 15,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', kind: 'attack', icon: 'staff', cost: 1, slots: 1, range: 1, damage: 3 },
      { id: 'block', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 0.5 },
      { id: 'special', kind: 'attack', icon: 'fire', cost: 3, slots: 1, range: 4, minRange: 2, damage: 4, projectile: true },
    ],
  },
  thief: {
    id: 'thief',
    resource: 'energy',
    hp: 16,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', kind: 'attack', icon: 'dagger', cost: 0, slots: 1, range: 1, damage: 2, quick: true },
      { id: 'dodge', kind: 'dodge', icon: 'dodge', cost: 2, slots: 1, step: -2 },
      { id: 'special', kind: 'attack', icon: 'dash', cost: 3, slots: 1, step: 2, range: 1, damage: 2, pierce: true },
    ],
  },
  orc: {
    id: 'orc',
    resource: 'energy',
    hp: 20,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', kind: 'attack', icon: 'axe', cost: 3, slots: 2, range: 2, damage: 5 },
      { id: 'special', kind: 'attack', icon: 'kick', cost: 2, slots: 1, range: 1, damage: 1, push: 1 },
    ],
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS);

export const POTIONS = {
  healing: { id: 'healing', heal: 3 },
  rage: { id: 'rage', damage: 2 },
  stone: { id: 'stone', armor: 2 },
};

export const AURAS = {
  fury: { id: 'fury', damage: 1 },
  stone: { id: 'stone', armor: 1 },
  vigor: { id: 'vigor', energy: 2 },
};

/**
 * What each player can draw before a round, every entry equally likely. A third
 * are potions, a third are auras and a third are `null`, which is nothing.
 */
export const EXTRAS_DRAW = [
  ...Object.keys(POTIONS).map((id) => ({ kind: 'potion', id })),
  ...Object.keys(AURAS).map((id) => ({ kind: 'aura', id })),
  null, null, null,
];

export function getCommand(characterId, commandId) {
  if (commandId === POTION_COMMAND.id) return POTION_COMMAND;
  return CHARACTERS[characterId].commands.find((command) => command.id === commandId);
}
