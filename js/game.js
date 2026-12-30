/** Runs matches between the player and an opponent, from choosing fighters to the result. */
import { CHARACTERS, CHARACTER_IDS } from './engine/characters.js';
import {
  DRAW, checksum, createMatch, isCompletePlan, resolveRound,
} from './engine/engine.js';
import { SessionError, decisionKey } from './net/session.js';
import {
  playMusic, playSound, setIntensity, stopMusic,
} from './sound/player.js';
import { h, show } from './ui/dom.js';
import { createHud } from './ui/hud.js';
import { createPlanner, narrate } from './ui/planner.js';
import { chooseFighter } from './ui/select.js';
import { openHelp } from './ui/help.js';
import { soundButton } from './ui/sound-button.js';

/** The arena brings a whole game framework along, so it is loaded separately and only once. */
let arenaPromise = null;
const stage = h('div', { class: 'stage' });

export function loadArena() {
  if (!arenaPromise) {
    arenaPromise = import(/* webpackChunkName: "arena" */ './scene/arena.js').then(({ createArena }) => createArena(stage));
  }
  return arenaPromise;
}

function resultText(state, seat) {
  const [mine, theirs] = [seat, 1 - seat].map((who) => CHARACTERS[state.fighters[who].character].name);
  if (state.winner === DRAW) return ['Draw', 'You both go down together.'];
  if (state.winner === seat) return ['You win!', `Your ${mine} beats the ${theirs} in round ${state.round}.`];
  return ['You lose', `The ${theirs} beats your ${mine} in round ${state.round}.`];
}

async function playMatch(root, session, seat, number, { computer, onLeave }) {
  /** Waits for the player, but gives up when the connection is gone. */
  const orLeave = (promise) => Promise.race([promise, session.ended]);

  playMusic('menu');
  const pickKey = decisionKey.fighter(number);
  const select = chooseFighter(root, { computer, onLeave });
  /** The computer is always ready first, which is not worth mentioning. */
  const watchPeer = (key, screen) => {
    if (computer) return;
    session.onPeerReady = (ready) => { if (ready === key) screen.peerIsReady(); };
    if (session.peerIsReady(key)) screen.peerIsReady();
  };
  watchPeer(pickKey, select);
  const choice = await orLeave(select.choice);
  const { values: characters, seed } = await session.exchange(pickKey, choice);
  if (!characters.every((id) => CHARACTER_IDS.includes(id))) throw new SessionError('Your friend picked an unknown fighter.');

  const arena = await orLeave(loadArena());
  const hud = createHud();
  const planner = createPlanner({ computer });
  session.ended.catch(() => planner.stop());
  show(root, h(
    'section',
    { class: 'fight' },
    h('div', { class: 'view' }, stage, hud.element, soundButton(), h('button', { type: 'button', class: 'help-button', 'aria-label': 'How to play', title: 'How to play', onclick: openHelp }, '?')),
    planner.element,
  ));

  let state = createMatch({ characters, seed });
  arena.show(state, seat);
  playMusic(state.background);

  while (state.winner === null) {
    const key = decisionKey.round(number, state.round);
    hud.setRound(state, seat);
    arena.setAura(state.aura);
    const planning = planner.plan(state, seat);
    watchPeer(key, planner);
    const plan = await orLeave(planning);

    const { values } = await session.exchange(key, { plan, check: checksum(state) });
    if (values.some((value) => value?.check !== checksum(state))) {
      throw new SessionError('The two games no longer agree with each other. Please start again.');
    }
    const plans = values.map((value) => value.plan);
    if (!plans.every((list, who) => isCompletePlan(state.fighters[who], list))) {
      throw new SessionError('Your friend sent a plan that breaks the rules.');
    }

    const before = state;
    const result = resolveRound(state, plans);
    state = result.state;
    const highlight = planner.watch(before, plans, seat);
    setIntensity(true);
    await orLeave(arena.playRound(result.slots, before.fighters, {
      onSlot: (index) => highlight(index, narrate(result.slots[index], before, seat)),
      onFighter: hud.setFighter,
    }));
    if (result.suddenDeath) {
      highlight(result.slots.length, `Sudden death: both lose ${result.suddenDeath} HP.`);
      // The next state already contains fresh energy, which belongs to the next round.
      const hurt = state.fighters.map((fighter, who) => ({ ...fighter, energy: result.slots.at(-1).fighters[who].energy }));
      await orLeave(arena.suddenDeath(result.suddenDeath, hurt, hud.setFighter));
    }
    setIntensity(false);
  }

  arena.celebrate(state.winner);
  stopMusic();
  playSound(state.winner === DRAW ? 'draw' : state.winner === seat ? 'win' : 'lose');
  await orLeave(planner.result(...resultText(state, seat), onLeave));
}

/**
 * Plays match after match. Only ends by throwing when the session does.
 * @param options.computer  if given, the opponent is the computer with these settings
 * @param options.onLeave   if given, there are buttons that call it to go back to the menu
 */
export async function playMatches(root, session, seat, options = {}) {
  for (let number = 1; ; number += 1) await playMatch(root, session, seat, number, options);
}
