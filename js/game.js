/** Runs matches between the player and an opponent, from choosing fighters to the result. */
import { CHARACTER_IDS } from './engine/characters.js';
import {
  DRAW, beforeDraw, checksum, createMatch, isCompletePlan, resolveRound,
} from './engine/engine.js';
import { extrasEnabled } from './extras.js';
import { t } from './language/index.js';
import { SessionError, decisionKey } from './net/session.js';
import { cleanName } from './player-name.js';
import {
  playMusic, playSound, setIntensity, stopMusic,
} from './sound/player.js';
import { h, show } from './ui/dom.js';
import { createDraw } from './ui/draw.js';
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

function resultText(state, seat, people) {
  const { result } = t();
  const [mine, theirs] = [people[seat], people[1 - seat]];
  if (state.winner === DRAW) return [result.draw, result.drawText];
  if (state.winner === seat) return [result.win, result.winText(mine, theirs, state.round)];
  return [result.lose, result.loseText(mine, theirs, state.round)];
}

async function playMatch(root, session, seat, number, { computer, onLeave, fixedName }) {
  /** Waits for the player, but gives up when the connection is gone. */
  const orLeave = (promise) => Promise.race([promise, session.ended]);

  playMusic('menu');
  const pickKey = decisionKey.fighter(number);
  const select = chooseFighter(root, { computer, onLeave, fixedName });
  /** The computer is always ready first, which is not worth mentioning. */
  const watchPeer = (key, screen) => {
    if (computer) return;
    session.onPeerReady = (ready) => { if (ready === key) screen.peerIsReady(); };
    if (session.peerIsReady(key)) screen.peerIsReady();
  };
  watchPeer(pickKey, select);
  const choice = await orLeave(select.choice);
  const { values: choices, seed } = await session.exchange(pickKey, { ...choice, extras: extrasEnabled() });
  const characters = choices.map((value) => value?.fighter);
  if (!characters.every((id) => CHARACTER_IDS.includes(id))) throw new SessionError('fighter');
  /** Both players, the way the texts need them. */
  const people = choices.map(({ fighter, name }, who) => ({ you: who === seat, character: fighter, name: cleanName(name) }));

  const arena = await orLeave(loadArena());
  const hud = createHud(people);
  const planner = createPlanner({ people, computer });
  const draw = createDraw(people);
  session.ended.catch(() => {
    planner.stop();
    draw.cancel();
  });
  show(root, h(
    'section',
    { class: 'fight' },
    h('div', { class: 'view' }, stage, draw.element, hud.element, soundButton(), h('button', { type: 'button', class: 'help-button', 'aria-label': t().menu.howToPlay, title: t().menu.howToPlay, onclick: openHelp }, '?')),
    planner.element,
  ));

  // Both have to play by the same rules, so player 1 decides about potions and auras.
  let state = createMatch({ characters, seed, extras: choices[0].extras });
  arena.show(state, seat);
  playMusic(state.background);

  while (state.winner === null) {
    const key = decisionKey.round(number, state.round);
    // What is drawn appears on a fighter and its bars once the reel stops.
    const shown = beforeDraw(state);
    hud.setRound(shown);
    shown.fighters.forEach((_, who) => arena.setAura(who, null));
    if (state.extras) {
      planner.prepare();
      await orLeave(draw.show(state.drew, (who) => {
        hud.setFighter(who, state.fighters[who]);
        arena.setAura(who, state.fighters[who].aura);
      }));
    }

    const planning = planner.plan(state, seat);
    watchPeer(key, planner);
    const plan = await orLeave(planning);

    const { values } = await session.exchange(key, { plan, check: checksum(state) });
    if (values.some((value) => value?.check !== checksum(state))) {
      throw new SessionError('disagree');
    }
    const plans = values.map((value) => value.plan);
    if (!plans.every((list, who) => isCompletePlan(state.fighters[who], list))) {
      throw new SessionError('plan');
    }

    const before = state;
    const result = resolveRound(state, plans);
    state = result.state;
    const highlight = planner.watch(before, plans);
    setIntensity(true);
    await orLeave(arena.playRound(result.slots, before.fighters, {
      onSlot: (index) => highlight(index, narrate(result.slots[index], people)),
      onFighter: hud.setFighter,
    }));
    if (result.suddenDeath) {
      highlight(result.slots.length, `${t().story.suddenDeath(result.suddenDeath)}.`);
      // The next state already contains fresh energy and potions, which belong to the next round.
      const hurt = result.slots.at(-1).fighters.map((fighter, who) => ({ ...fighter, hp: state.fighters[who].hp }));
      await orLeave(arena.suddenDeath(result.suddenDeath, hurt, hud.setFighter));
    }
    setIntensity(false);
  }

  arena.celebrate(state.winner);
  stopMusic();
  playSound(state.winner === DRAW ? 'draw' : state.winner === seat ? 'win' : 'lose');
  await orLeave(planner.result(...resultText(state, seat, people), onLeave));
}

/**
 * Plays match after match. Only ends by throwing when the session does.
 * @param options.computer  if given, the opponent is the computer with these settings
 * @param options.onLeave   if given, there are buttons that call it to go back to the menu
 * @param options.fixedName if given, the player has this name and cannot change it
 */
export async function playMatches(root, session, seat, options = {}) {
  for (let number = 1; ; number += 1) await playMatch(root, session, seat, number, options);
}
