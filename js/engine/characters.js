/**
 * All fighters, commands, potions and auras, described as plain data.
 * This file is the single source of truth for the numbers: the engine, the UI
 * texts and the balance script all read from here.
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
 *   heavy      even a full block only halves the damage
 *   quick      also hits a target that was in range before anyone moved
 *   reduction  share of the damage a block absorbs (1 = everything)
 */

const forward = {
  id: 'forward', name: 'Forward', kind: 'move', icon: 'forward', cost: -1, slots: 1, step: 1,
};
const back = {
  id: 'back', name: 'Back', kind: 'move', icon: 'back', cost: 0, slots: 1, step: -1,
};

export const POTION_COMMAND = {
  id: 'potion', name: 'Potion', kind: 'potion', icon: 'potion', cost: 0, slots: 1,
};

export const CHARACTERS = {
  knight: {
    id: 'knight',
    name: 'Knight',
    title: 'Shield of the realm',
    bio: 'Shiny armour, a sword and a shield that stops almost anything. Patient and hard to crack.',
    arena: 'Castle',
    resource: 'Energy',
    hp: 22,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', name: 'Sword', kind: 'attack', icon: 'sword', cost: 2, slots: 1, range: 1, damage: 4 },
      { id: 'block', name: 'Shield', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 1 },
      { id: 'special', name: 'Shield bash', kind: 'attack', icon: 'bash', cost: 2, slots: 1, range: 1, damage: 3, pierce: true, push: 1 },
    ],
  },
  zombie: {
    id: 'zombie',
    name: 'Zombie',
    title: 'Fresh from the grave',
    bio: 'His claws are weak, but the poison keeps biting. Grabs anyone who tries to keep a distance.',
    arena: 'Cemetery',
    resource: 'Energy',
    hp: 20,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', name: 'Claws', kind: 'attack', icon: 'claw', cost: 2, slots: 1, range: 1, damage: 2, poison: 3 },
      { id: 'block', name: 'Arms up', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 0.5 },
      { id: 'special', name: 'Grab', kind: 'attack', icon: 'grab', cost: 2, slots: 1, range: 2, damage: 2, pierce: true, push: -1 },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'Keeper of the library',
    bio: 'Throws fireballs from afar and shoves people away with a staff. Runs dry when mana is wasted.',
    arena: 'Library',
    resource: 'Mana',
    hp: 18,
    energy: 6,
    commands: [
      forward,
      back,
      { id: 'attack', name: 'Staff', kind: 'attack', icon: 'staff', cost: 1, slots: 1, range: 1, damage: 2, push: 1 },
      { id: 'block', name: 'Ward', kind: 'block', icon: 'shield', cost: 1, slots: 1, reduction: 0.5 },
      { id: 'special', name: 'Fireball', kind: 'attack', icon: 'fire', cost: 3, slots: 1, range: 4, minRange: 2, damage: 4, projectile: true },
    ],
  },
  thief: {
    id: 'thief',
    name: 'Thief',
    title: 'Shadow of the forest',
    bio: 'Her daggers cost nothing and strike before you can step away. She never blocks, she is simply not there.',
    arena: 'Forest',
    resource: 'Energy',
    hp: 13,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', name: 'Daggers', kind: 'attack', icon: 'dagger', cost: 0, slots: 1, range: 1, damage: 2, quick: true },
      { id: 'dodge', name: 'Leap back', kind: 'dodge', icon: 'dodge', cost: 2, slots: 1, step: -2 },
      { id: 'special', name: 'Dash stab', kind: 'attack', icon: 'dash', cost: 2, slots: 1, step: 2, range: 1, damage: 3, pierce: true },
    ],
  },
  orc: {
    id: 'orc',
    name: 'Orc',
    title: 'Chief of the war camp',
    bio: 'Too proud to block and too heavy to jump. The axe is slow, but it reaches far and no shield fully stops it.',
    arena: 'War camp',
    resource: 'Energy',
    hp: 20,
    energy: 5,
    commands: [
      forward,
      back,
      { id: 'attack', name: 'Axe smash', kind: 'attack', icon: 'axe', cost: 3, slots: 2, range: 2, damage: 5, heavy: true },
      { id: 'special', name: 'Kick', kind: 'attack', icon: 'kick', cost: 2, slots: 1, range: 1, damage: 1, push: 1 },
    ],
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS);

export const POTIONS = {
  healing: { id: 'healing', name: 'Healing potion', heal: 3, description: 'Restores 3 HP.' },
  rage: { id: 'rage', name: 'Rage potion', damage: 2, description: 'Your hits deal +2 damage until the end of the round.' },
  stone: { id: 'stone', name: 'Stone potion', armor: 2, description: 'Hits against you deal 2 less damage until the end of the round.' },
};

export const POTION_IDS = Object.keys(POTIONS);

export const AURAS = {
  fury: { id: 'fury', name: 'Aura of fury', damage: 1, description: 'All hits deal +1 damage.' },
  stone: { id: 'stone', name: 'Aura of stone', armor: 1, description: 'All hits deal 1 less damage.' },
  vigor: { id: 'vigor', name: 'Aura of vigor', energy: 2, description: 'Both fighters start with 2 extra energy.' },
};

export const AURA_IDS = Object.keys(AURAS);

export function getCommand(characterId, commandId) {
  if (commandId === POTION_COMMAND.id) return POTION_COMMAND;
  return CHARACTERS[characterId].commands.find((command) => command.id === commandId);
}

/** Short rules text for a command, generated so that it always matches the numbers. */
export function describeCommand(command) {
  const parts = [];
  if (command.kind === 'move') {
    parts.push(command.step > 0 ? 'Step towards the opponent.' : 'Step away from the opponent.');
  }
  if (command.kind === 'dodge') parts.push(`Jump back ${-command.step} tiles and avoid every attack.`);
  if (command.kind === 'block') {
    parts.push(command.reduction === 1 ? 'Stops all damage.' : `Stops ${command.reduction * 100}% of the damage.`);
  }
  if (command.kind === 'attack') {
    if (command.step) parts.push(`Dash up to ${command.step} tiles, then strike.`);
    parts.push(`${command.damage} damage.`);
    if (command.minRange) parts.push(`Range ${command.minRange}-${command.range}, not at point-blank.`);
    else parts.push(`Range ${command.range}.`);
    if (command.poison) parts.push(`Poison: 1 damage for ${command.poison} slots.`);
    if (command.pierce) parts.push('Ignores block.');
    if (command.heavy) parts.push('Block stops only half.');
    if (command.quick) parts.push('Too quick to sidestep.');
    if (command.push > 0) parts.push(`Pushes ${command.push} tile.`);
    if (command.push < 0) parts.push(`Pulls ${-command.push} tile closer.`);
  }
  if (command.slots > 1) parts.push(`Takes ${command.slots} slots.`);
  return parts.join(' ');
}
