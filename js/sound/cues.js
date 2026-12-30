/** Which sound effect belongs to what happens in the arena. */

/** The swing and the hit of every attack, by the picture of the command. */
const WEAPONS = {
  sword: ['swing', 'slash'],
  bash: ['swing', 'thud'],
  claw: ['swish', 'claw'],
  grab: ['swing', 'grab'],
  staff: ['swing', 'thud'],
  fire: ['cast', 'blast'],
  dagger: ['swish', 'stab'],
  dash: ['swish', 'stab'],
  axe: ['heave', 'crunch'],
  kick: ['swing', 'thud'],
};

/** What it sounds like when somebody blocks. */
const BLOCKS = { knight: 'clang', zombie: 'parry', mage: 'ward' };

export const swingSound = (command) => WEAPONS[command.icon][0];
export const hitSound = (command) => WEAPONS[command.icon][1];
export const blockSound = (character) => BLOCKS[character];

/** @param command  the command that made the fighter move */
export function moveSound(command) {
  if (command.kind === 'dodge') return 'jump';
  return command.kind === 'attack' ? 'dash' : 'step';
}
