import { LEVELS, playAsComputer } from './computer.js';
import { PlayerLeft, createExit } from './exit.js';
import { playWithFriend } from './friend.js';
import { loadArena, playMatches } from './game.js';
import { labelPage, t } from './language/index.js';
import { linkTransports } from './net/linked-transport.js';
import { isPairingCode } from './net/pairing-code.js';
import { Session } from './net/session.js';
import { wake } from './sound/player.js';
import { recall, remember } from './storage.js';
import { h } from './ui/dom.js';
import { showTitle } from './ui/title.js';

const root = document.getElementById('app');

/** @param notice  { message, error } if there is something to tell the player */
function showMenu(notice = {}) {
  const button = (text, onclick) => h('button', { type: 'button', class: 'primary', onclick }, text);
  showTitle(root, {
    ...notice,
    actions: [
      button(t().menu.playAlone, playAlone),
      button(t().menu.playFriend, () => playFriend()),
    ],
    onLanguage() {
      showMenu();
      root.querySelector('.language[aria-pressed="true"]').focus();
    },
  });
}

/** The settings of the computer opponent. The browser remembers the level. */
function createOpponent() {
  const level = recall('level');
  return {
    level: Object.hasOwn(LEVELS, level) ? level : 'normal',
    setLevel(id) {
      this.level = id;
      remember('level', id);
    },
  };
}

/** Plays against the computer until the player goes back to the menu. */
async function playAlone() {
  const [here, there] = linkTransports();
  const session = new Session(here, 0);
  const computer = new Session(there, 1);
  const opponent = createOpponent();
  const { leave, orLeave } = createExit();

  // If the computer fails, the match cannot go on either.
  playAsComputer(computer, 1, opponent).catch((error) => session.end(error));
  try {
    await orLeave(playMatches(root, session, 0, { computer: opponent, onLeave: leave }));
  } catch (error) {
    if (error instanceof PlayerLeft) {
      showMenu();
      return;
    }
    console.error(error);
    showTitle(root, { error: true, message: t().errors.unknown });
  } finally {
    [session, computer].forEach((side) => side.end(new PlayerLeft()));
  }
}

/** @param code  the invitation of a friend. Without one, this player invites. */
async function playFriend(code) {
  showMenu(await playWithFriend(root, code));
}

labelPage();
// The QR code of a friend leads to this page, with an invitation at the end of the address.
if (isPairingCode(window.location.hash)) playFriend(window.location.hash);
else showMenu();
window.addEventListener('hashchange', () => { if (isPairingCode(window.location.hash)) window.location.reload(); });
wake();
loadArena().catch((error) => {
  console.error(error);
  showTitle(root, { error: true, message: t().errors.loading });
});
