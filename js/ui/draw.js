import { EXTRAS_DRAW } from '../engine/characters.js';
import { t } from '../language/index.js';
import { playSound } from '../sound/player.js';
import { h, icon } from './dom.js';
import { auraIcon } from './help.js';
import { playerLabel } from './hud.js';

/** When the reels of player 1 and player 2 stop. In milliseconds. */
const STOPS = [1050, 1700];
/** Pictures that fly by on the slower reel. */
const PICTURES = 24;
/** How long everybody can look at the result. */
const PAUSE = 1200;

const picture = (drawn) => {
  if (!drawn) return 'nothing';
  return drawn.kind === 'aura' ? auraIcon(drawn.id) : drawn.id;
};

const nameOf = (drawn) => {
  const { drawing, potions, auras } = t();
  if (!drawn) return drawing.nothing;
  return (drawn.kind === 'aura' ? auras : potions)[drawn.id].name;
};

/** The reel of one player. It already knows what it stops at. */
function createReel(title, drawn, duration) {
  const count = Math.round((PICTURES * duration) / STOPS.at(-1));
  // Everything flies by equally often, in a new order every time.
  const different = [...new Set(EXTRAS_DRAW)]
    .map((entry) => [Math.random(), entry]).sort(([a], [b]) => a - b).map(([, entry]) => entry);
  const entries = [...Array.from({ length: count }, (_, i) => different[i % different.length]), drawn];
  const strip = h('div', { class: 'strip' }, entries.map((entry) => icon(picture(entry))));
  const caption = h('p', { class: 'caption', role: 'status' });
  const element = h('div', { class: 'reel' }, h('p', { class: 'reel-title' }, title), h('div', { class: 'window' }, strip), caption);
  return {
    element,
    spin(hurried) {
      const end = `translateY(${(-100 * count) / entries.length}%)`;
      return strip.animate({ transform: ['translateY(0)', end] }, { duration: hurried ? 1 : duration, easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)', fill: 'forwards' });
    },
    stop() {
      element.classList.add(drawn ? 'won' : 'empty');
      caption.textContent = nameOf(drawn);
    },
  };
}

/**
 * Shows on top of the arena what the players draw before a round, one reel each.
 * @param people  both players: { you, character, name }
 */
export function createDraw(people) {
  const element = h('div', { class: 'draw', hidden: true });
  let cancelled = false;

  return {
    element,

    /**
     * Resolves once everybody has seen the result. A tap or a key makes it faster.
     * @param drew      what each player drew, see EXTRAS_DRAW
     * @param onReveal  (who) the reel of a player has stopped
     */
    async show(drew, onReveal) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const reels = drew.map((drawn, who) => createReel(playerLabel(people[who]), drawn, STOPS[who]));
      element.replaceChildren(...reels.map((reel) => reel.element));
      element.className = 'draw';
      element.hidden = false;

      const spins = reels.map((reel) => reel.spin(calm));
      // The clicks slow down together with the reels.
      const ticks = calm ? [] : Array.from({ length: PICTURES }, (_, i) => (
        setTimeout(playSound, STOPS.at(-1) * (1 - Math.sqrt(1 - i / PICTURES)), 'tick')
      ));

      let hurry = () => {};
      const skip = () => {
        ticks.forEach(clearTimeout);
        spins.forEach((spin) => spin.finish());
        hurry();
      };
      const onKey = (event) => {
        if (['Enter', ' ', 'Escape'].includes(event.key) && !(event.target instanceof HTMLButtonElement) && !document.querySelector('dialog[open]')) skip();
      };
      element.addEventListener('pointerdown', skip);
      document.addEventListener('keydown', onKey);

      await Promise.all(reels.map(async (reel, who) => {
        await spins[who].finished;
        if (cancelled) return;
        reel.stop();
        playSound(drew[who] ? 'reveal' : 'dud');
        onReveal(who);
      }));
      await new Promise((resolve) => {
        hurry = resolve;
        setTimeout(resolve, PAUSE);
      });

      element.removeEventListener('pointerdown', skip);
      document.removeEventListener('keydown', onKey);
      element.classList.add('leaving');
      setTimeout(() => { if (element.classList.contains('leaving')) element.hidden = true; }, 250);
    },

    /** The match is over early, so nothing may change on the screen anymore. */
    cancel() {
      cancelled = true;
    },
  };
}
