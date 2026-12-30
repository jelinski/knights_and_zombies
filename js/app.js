import { LEVELS, playAsComputer } from './computer.js';
import { loadArena, playMatches } from './game.js';
import { BroadcastTransport } from './net/broadcast-transport.js';
import { linkTransports } from './net/linked-transport.js';
import { Session, SessionError } from './net/session.js';
import { setSoundMode, wake } from './sound/player.js';
import { recall, remember } from './storage.js';
import { h } from './ui/dom.js';
import { showTitle } from './ui/title.js';

const root = document.getElementById('app');

class PlayerLeft extends Error {}

/** The main menu. `friendActions` are the ways to play against another person. */
function showMenu(friendActions) {
  showTitle(root, {
    actions: [
      h('button', { type: 'button', class: 'primary', onclick: () => playAlone(friendActions) }, 'Play against the computer'),
      ...friendActions,
    ],
  });
}

/** Leaves a room by opening the page without one. Reloading alone would come back to the same room. */
const leaveRoom = () => window.location.assign(window.location.pathname);
const menuButton = () => h('button', { type: 'button', onclick: leaveRoom }, 'Back to menu');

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
function playAlone(friendActions) {
  const [here, there] = linkTransports();
  const session = new Session(here, 0);
  const computer = new Session(there, 1);
  const opponent = createOpponent();
  const onLeave = () => [session, computer].forEach((side) => side.end(new PlayerLeft()));

  // If the computer fails, the match cannot go on either.
  playAsComputer(computer, 1, opponent).catch((error) => session.end(error));
  playMatches(root, session, 0, { computer: opponent, onLeave }).catch((error) => {
    if (error instanceof PlayerLeft) {
      showMenu(friendActions);
      return;
    }
    console.error(error);
    showTitle(root, { error: true, message: 'Something went wrong. Reload the page to start again.' });
  });
}

/** Keeps a match running over a transport, also when the friend leaves and comes back. */
function connect(transport, seat, waiting) {
  let session = null;

  transport.onOpen = () => {
    session = new Session(transport, seat);
    playMatches(root, session, seat, { onLeave: leaveRoom }).catch((error) => {
      if (error instanceof PlayerLeft) {
        showTitle(root, { ...waiting, message: 'Your friend left the match. Waiting for them to come back…' });
        return;
      }
      if (!(error instanceof SessionError)) console.error(error);
      transport.close();
      showTitle(root, {
        error: true,
        actions: [menuButton()],
        message: error instanceof SessionError ? error.message : 'Something went wrong. Reload both pages to start again.',
      });
    });
  };
  transport.onClose = (reason) => {
    if (reason === 'taken') {
      showTitle(root, {
        error: true,
        actions: [menuButton()],
        message: 'This player is already in the match, in another window.',
      });
    } else {
      session?.end(new PlayerLeft());
    }
  };

  window.addEventListener('pagehide', () => transport.close());
  // A page restored from the back/forward cache has already said goodbye.
  window.addEventListener('pageshow', (event) => { if (event.persisted) window.location.reload(); });
  transport.start();
}

/* ---------------------------------------------------------------------------
 * DEVELOPMENT ONLY: play in two windows of one browser. This part and
 * broadcast-transport.js will be replaced by pairing two phones with QR codes.
 * ------------------------------------------------------------------------ */

function startLocalTest() {
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room');
  const seat = params.get('player') === '2' ? 1 : 0;

  const urlFor = (id, player) => {
    const url = new URL(window.location.href);
    url.search = new URLSearchParams({ room: id, player });
    return url.href;
  };
  const openSecondWindow = (id) => window.open(urlFor(id, 2), `knights-and-zombies-${id}`, 'popup,width=900,height=860');

  const host = (id) => {
    const link = h('a', { href: urlFor(id, 2), target: '_blank' }, 'open it in a new tab');
    const waiting = {
      message: 'Waiting for player 2…',
      actions: [
        h('button', { type: 'button', class: 'primary', onclick: () => openSecondWindow(id) }, 'Open the player 2 window'),
        menuButton(),
        h('p', { class: 'small' }, 'No window? Your browser may have blocked it, so ', link, '.'),
      ],
    };
    showTitle(root, waiting);
    connect(new BroadcastTransport(id, 0), 0, waiting);
  };

  if (room && seat === 1) {
    // Two windows on one computer would play the same music twice.
    setSoundMode('off', { keep: false });
    const waiting = { message: 'Looking for player 1. Keep their window open…', actions: [menuButton()] };
    showTitle(root, waiting);
    connect(new BroadcastTransport(room, 1), 1, waiting);
  } else if (room) {
    host(room);
  } else {
    showMenu([h('button', {
      type: 'button',
      class: 'primary',
      onclick: () => {
        const id = Math.random().toString(36).slice(2, 8);
        // Keeping the room in the address lets player 1 reload without losing player 2.
        window.history.replaceState(null, '', urlFor(id, 1));
        openSecondWindow(id);
        host(id);
      },
    }, 'Open the player 2 window')]);
  }
}

startLocalTest();
wake();
loadArena().catch((error) => {
  console.error(error);
  showTitle(root, { error: true, message: 'The game could not be loaded. Check your connection and reload the page.' });
});
