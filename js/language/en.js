/** English texts. Every language file has the same structure, see index.js. */
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const tiles = (n) => count(n, 'tile', 'tiles');
const slots = (n) => count(n, 'slot', 'slots');

const fighters = {
  knight: {
    name: 'Knight',
    title: 'Shield of the realm',
    bio: 'Shiny armour, a sword and a shield that stops almost anything. Patient and hard to crack.',
    arena: 'Castle',
    commands: { attack: 'Sword', block: 'Shield', special: 'Shield bash' },
  },
  zombie: {
    name: 'Zombie',
    title: 'Fresh from the grave',
    bio: 'His claws are weak, but the poison keeps biting. Grabs anyone who tries to keep a distance.',
    arena: 'Cemetery',
    commands: { attack: 'Claws', block: 'Arms up', special: 'Grab' },
  },
  mage: {
    name: 'Mage',
    title: 'Keeper of the library',
    bio: 'Throws fireballs from afar and hits hard with a staff. Fragile, and runs dry when mana is wasted.',
    arena: 'Library',
    commands: { attack: 'Staff', block: 'Ward', special: 'Fireball' },
  },
  thief: {
    name: 'Thief',
    title: 'Shadow of the forest',
    bio: 'Her daggers cost nothing and strike before you can step away. She never blocks, she is simply not there.',
    arena: 'Forest',
    commands: { attack: 'Daggers', dodge: 'Leap back', special: 'Dash stab' },
  },
  orc: {
    name: 'Orc',
    title: 'Chief of the war camp',
    bio: 'Too proud to block and too heavy to jump. The axe is slow, but it reaches far and hits harder than anything else.',
    arena: 'War camp',
    commands: { attack: 'Axe smash', special: 'Kick' },
  },
};

const potions = {
  healing: { name: 'Healing potion', effect: ({ heal }) => `Restores ${heal} HP.` },
  rage: { name: 'Rage potion', effect: ({ damage }) => `Your hits deal +${damage} damage until the end of the round.` },
  stone: { name: 'Stone potion', effect: ({ armor }) => `Hits against you deal ${armor} less damage until the end of the round.` },
};

/** The opponent at the start of a sentence: the name of the player, or else "The Orc". */
const opponent = ({ name, character }) => name || `The ${fighters[character].name}`;

/** Who does something: "You use", "The Orc uses" or "Anna uses". */
const does = (who, mine, theirs) => (who.you ? `You ${mine}` : `${opponent(who)} ${theirs}`);

export default {
  name: 'English',
  title: 'Knights & Zombies',

  menu: {
    tagline: 'Plan five moves in secret, then watch them collide. Duel a friend or the computer.',
    playAlone: 'Play against the computer',
    playFriend: 'Play with a friend',
    howToPlay: 'How to play',
    back: 'Back to menu',
    language: 'Language',
    madeWith: 'Vibe coded with ',
    friendLeft: 'Your friend has left the game.',
  },

  /** Connecting two phones with QR codes. */
  friend: {
    step: (n) => `Step ${n} of 2`,
    code: 'QR code',
    allowCamera: 'Please allow the camera. You will need it to scan a code in a moment.',
    preparing: 'Preparing your code…',
    showInvitation: 'Let your friend scan this code with the camera of their phone.',
    waiting: 'Waiting for your friend…',
    scan: 'Scan their code',
    scanReply: 'Now your friend has a code too. Point your camera at their screen.',
    showAgain: 'Show my code again',
    showReply: 'Show this code to your friend, so that their game can scan it.',
    keepOpen: 'Keep this page open. The game starts by itself.',
    connecting: 'Connecting…',
    notFound: 'The phones cannot find each other. Connect both to the same Wi-Fi, or one to the hotspot of the other, and try again.',
    tryAgain: 'Try again',
    interrupted: 'No connection to your friend. Trying to get it back…',
  },

  extras: { on: 'Potions and auras: on', off: 'Potions and auras: off' },

  sound: { all: 'Sound: on', effects: 'Sound: effects only', off: 'Sound: off' },

  errors: {
    unknown: 'Something went wrong. Reload the page to start again.',
    loading: 'The game could not be loaded. Check your connection and reload the page.',
    unsupported: 'This browser cannot connect you to a friend. Open the game in Chrome or Safari.',
    cameraBlocked: 'The game may not use the camera. Allow it in the settings of your browser, or let your friend invite you.',
    noCamera: 'There is no camera here. Let your friend invite you instead.',
    cameraBusy: 'The camera does not start. Close other apps that use it, and try again.',
    otherCode: 'This code does not belong to the game.',
    oldReply: 'This is a reply to an older code. Let your friend scan yours again.',
    damaged: 'This code is incomplete. Please scan it again.',
    version: 'Your friend runs a different version of the game. Reload both pages.',
    changed: 'Your friend changed their choice after locking it in.',
    fighter: 'Your friend picked an unknown fighter.',
    plan: 'Your friend sent a plan that breaks the rules.',
    disagree: 'The two games no longer agree with each other. Please start again.',
  },

  fighters,
  commands: { forward: 'Forward', back: 'Back', potion: 'Potion' },
  potions,
  /** `who` has the aura: { you, character, name }. */
  auras: {
    fury: { name: 'Aura of fury', short: 'fury', effect: ({ damage }, who) => `${does(who, 'deal', 'deals')} +${damage} damage per hit.` },
    stone: { name: 'Aura of stone', short: 'stone', effect: ({ armor }, who) => `${does(who, 'take', 'takes')} ${armor} less damage per hit.` },
    vigor: { name: 'Aura of vigor', short: 'vigor', effect: ({ energy }, who) => `${does(who, 'get', 'gets')} ${energy} extra energy.` },
  },

  hp: (n) => `${n} HP`,
  /** @param resource  'energy' or 'mana' */
  resource: (n, resource) => `${n} ${resource}`,
  resourceOf: (n, max, resource) => `${resource === 'mana' ? 'Mana' : 'Energy'}: ${n} of ${max}`,
  free: 'free',
  slots,

  /** Short rules text for a command, generated so that it always matches the numbers. */
  describe(command) {
    const parts = [];
    if (command.kind === 'move') {
      parts.push(command.step > 0 ? 'Step towards the opponent.' : 'Step away from the opponent.');
    }
    if (command.kind === 'dodge') parts.push(`Jump back ${tiles(-command.step)} and avoid every attack.`);
    if (command.kind === 'block') {
      parts.push(command.reduction === 1 ? 'Stops all damage.' : `Stops ${command.reduction * 100}% of the damage.`);
    }
    if (command.kind === 'attack') {
      if (command.step) parts.push(`Dash up to ${tiles(command.step)}, then strike.`);
      parts.push(`${command.damage} damage.`);
      if (command.minRange) parts.push(`Range ${command.minRange}-${command.range}, not at point-blank.`);
      else parts.push(`Range ${command.range}.`);
      if (command.poison) parts.push(`Poison: 1 damage for ${slots(command.poison)}.`);
      if (command.pierce) parts.push('Ignores block.');
      if (command.quick) parts.push('Too quick to sidestep.');
      if (command.push > 0) parts.push(`Pushes ${tiles(command.push)}.`);
      if (command.push < 0) parts.push(`Pulls ${tiles(-command.push)} closer.`);
    }
    if (command.slots > 1) parts.push(`Takes ${slots(command.slots)}.`);
    return parts.join(' ');
  },

  select: {
    title: 'Choose your fighter',
    name: 'Player name',
    optional: 'optional',
    fighters: 'Fighters',
    difficulty: 'Difficulty',
    levels: { easy: 'Easy', normal: 'Normal' },
    about: (id) => `${fighters[id].title}. Home arena: ${fighters[id].arena}.`,
    confirm: (id) => `Fight as the ${fighters[id].name}`,
    preparing: 'Preparing the arena…',
    waiting: 'Waiting for your friend to choose…',
    friendIsReady: 'Your friend has already chosen.',
  },

  /** The draw before a round. */
  drawing: {
    nothing: 'Nothing',
    hint: 'A potion, an aura or nothing? Tap the arena to speed it up.',
  },

  plan: {
    fill: (n, computer) => `Fill ${n} slots. ${computer ? 'The computer' : 'Your friend'} cannot see your plan.`,
    suddenDeath: (damage) => `Sudden death: both lose ${damage} HP after this round.`,
    left: (n, max, resource) => `${resource === 'mana' ? 'Mana' : 'Energy'} left: ${n} of ${max}`,
    distance: (who, n) => (n === 1 ? 'You stand right next to each other.' : `${opponent(who)} is ${tiles(n)} away.`),
    slot: (n, name) => `Slot ${n}: ${name}`,
    remove: 'Remove',
    ready: 'Ready',
    clear: 'Clear',
    locked: 'Locked in.',
    lockedWaiting: 'Locked in. Waiting for your friend…',
    friendIsReady: 'Your friend is ready.',
    refusals: {
      energy: (resource) => `Not enough ${resource} for that. Forward gives 1 back.`,
      slots: () => 'There is no room for that in this round.',
      potion: () => 'You have only one potion.',
    },
  },

  /** What happens in the arena. `who` is { you, character, name }, and the name can be empty. */
  story: {
    you: (name) => `${name} (you)`,
    round: (n) => `Round ${n}`,
    poisoned: (n) => `Poisoned for ${n} more ${n === 1 ? 'slot' : 'slots'}`,
    windup: (who) => does(who, 'wind up a big hit', 'winds up a big hit'),
    drink: (who, potion) => does(who, `drink a ${potions[potion].name.toLowerCase()}`, `drinks a ${potions[potion].name.toLowerCase()}`),
    clash: 'You bounce off each other',
    poison: (who, damage) => does(who, `lose ${damage} HP to poison`, `loses ${damage} HP to poison`),
    strike(who, command, result, damage) {
      const name = fighters[who.character].commands[command];
      const outcome = {
        hit: `${damage} damage`, miss: 'miss', dodged: 'dodged', blocked: damage ? `blocked, ${damage} damage gets through` : 'blocked',
      }[result];
      return does(who, `use ${name}: ${outcome}`, `uses ${name}: ${outcome}`);
    },
    nothing: 'You both look for a better position',
    suddenDeath: (damage) => `Sudden death: both lose ${damage} HP`,
  },

  /** Big letters painted in the arena. js/art/lettering.js has to know all of them. */
  shouts: { you: 'YOU', miss: 'MISS', dodge: 'DODGE', block: 'BLOCK', rage: 'RAGE', stone: 'STONE' },

  result: {
    draw: 'Draw',
    drawText: 'You both go down together.',
    win: 'You win!',
    winText: (mine, theirs, round) => `Your ${fighters[mine.character].name} beats ${theirs.name || `the ${fighters[theirs.character].name}`} in round ${round}.`,
    lose: 'You lose',
    loseText: (mine, theirs, round) => `${opponent(theirs)} beats your ${fighters[mine.character].name} in round ${round}.`,
    again: 'Play again',
  },

  help: {
    close: 'Close',
    steps: ({ slots: n }) => [
      `Every round you and your opponent each plan ${n} slots in secret.`,
      'When both are ready, the plans play out at the same time, slot by slot.',
      'Bring your opponent down to 0 HP to win. If you fall together, it is a draw.',
    ],
    tipsTitle: 'Good to know',
    tips: ({ energyPerRound, suddenDeathRound }) => [
      'In each slot everybody moves first and strikes second. Step back in time and a sword hits only air.',
      `Attacks and blocks cost energy (mana for the Mage). Forward gives 1 back, and every new round gives ${energyPerRound}.`,
      'Block and Leap back protect you only in the slot they are played.',
      'If both step on the same tile, you bounce off each other.',
      `From round ${suddenDeathRound} on, sudden death hurts both fighters after each round, a bit more every time.`,
    ],
    drawTitle: 'The draw',
    draw: 'Before every round, you and your opponent each draw a potion, an aura or nothing.',
    potionsTitle: 'Potions',
    potions: 'Drinking a potion takes one slot. You keep it until you drink it or draw another one.',
    aurasTitle: 'Auras',
    auras: 'An aura makes your fighter glow. It works by itself, only for you and only in this round.',
    extras: 'You can switch off potions and auras on the main menu. In a match with a friend, the setting of the player who invites counts.',
    fightersTitle: 'Fighters',
  },
};
