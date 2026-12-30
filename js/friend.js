/**
 * Plays against a friend on another device. Two QR codes connect them: player 1
 * shows an invitation, player 2 scans it and gets a reply, and player 1 scans that.
 */
import { PlayerLeft, createExit } from './exit.js';
import { GameError } from './game-error.js';
import { playMatches } from './game.js';
import { t } from './language/index.js';
import { decodePairing } from './net/pairing-code.js';
import { Session } from './net/session.js';
import { WebRtcTransport } from './net/webrtc-transport.js';
import { playSound } from './sound/player.js';
import { Camera } from './ui/camera.js';
import { h } from './ui/dom.js';
import { createPairing } from './ui/pairing.js';
import { keepAwake } from './wake-lock.js';

class FriendLeft extends Error {}

/** Takes the code out of the address, so that reloading the page leads to the menu. */
const forgetCode = () => window.history.replaceState(null, '', window.location.pathname);

/** A connection cannot survive a reload, so the browser should ask first. */
const askBeforeUnload = (event) => event.preventDefault();

/**
 * Connects to a friend and plays until one of the two leaves.
 * @param code  the invitation of a friend. Without one, this player invites.
 * @returns {Promise<{ message?: string, error?: boolean }>}  what the menu should say afterwards
 */
export async function playWithFriend(root, code = null) {
  const { leave, orLeave } = createExit();
  const screens = createPairing(root, leave);
  const camera = new Camera();
  let transport = null;

  /** Player 2: shows the reply until the friend has scanned it. Returns the seat of this player. */
  async function join(invitation) {
    screens.prepare();
    transport = new WebRtcTransport();
    screens.reply(await orLeave(transport.join(invitation)));
    await orLeave(transport.opened);
    return 1;
  }

  /** Player 1: shows an invitation, then scans the reply. Returns the seat of this player. */
  async function invite() {
    // This comes first, because browsers hide the address of a device that may not use the camera.
    screens.allowCamera();
    await orLeave(camera.open());
    screens.prepare();
    transport = new WebRtcTransport();
    const invitation = await orLeave(transport.invite());
    const { id } = decodePairing(invitation);
    const link = `${window.location.origin}${window.location.pathname}#${invitation}`;

    const check = (text) => {
      const found = decodePairing(text);
      if (found.replyTo && found.replyTo !== id) throw new GameError('oldReply');
      // The screen of the friend may still show this player's own code in their camera app.
      return found.id === id ? null : found;
    };
    let knocked = false;
    transport.knocked.then(() => { knocked = true; });
    let scanned = null;
    while (!scanned) {
      const next = [screens.invitation(link)];
      // Goes on by itself when the friend comes, but not if the player wants to see the code once more.
      if (!knocked) next.push(transport.knocked);
      await orLeave(Promise.race(next));
      await orLeave(camera.open());
      scanned = await orLeave(screens.scan(camera, check));
    }
    playSound('ready');

    if (!scanned.replyTo) {
      // Both have pressed "Play with a friend". Whoever is first to scan the other becomes player 2.
      transport.close();
      return join(scanned);
    }
    await orLeave(transport.accept(scanned));
    const giveUp = screens.connecting().then(() => 'again');
    if (await orLeave(Promise.race([transport.opened, giveUp])) !== 'again') return 0;
    transport.close();
    return invite();
  }

  const interrupted = h('div', { class: 'interrupted', role: 'alert' }, h('p', {}, t().friend.interrupted), h('button', { type: 'button', onclick: leave }, t().menu.back));

  async function play(seat) {
    const session = new Session(transport, seat);
    transport.onClose = () => session.end(new FriendLeft());
    transport.onConnection = (connected) => {
      if (connected) interrupted.remove();
      else document.body.append(interrupted);
    };
    try {
      await orLeave(playMatches(root, session, seat, { onLeave: leave }));
    } finally {
      session.end(new PlayerLeft());
    }
  }

  const sayGoodbye = () => {
    transport?.close();
    // Some browsers keep the page and bring it back later, but the connection is gone.
    window.addEventListener('pageshow', () => window.location.reload());
  };

  window.addEventListener('pagehide', sayGoodbye);
  keepAwake(true);
  try {
    const seat = await (code ? join(decodePairing(code)) : invite());
    camera.close();
    // Until now, reloading the page would have made a new reply.
    forgetCode();
    window.addEventListener('beforeunload', askBeforeUnload);
    document.documentElement.classList.add('connected');
    await play(seat);
    return {};
  } catch (error) {
    if (error instanceof PlayerLeft) return {};
    if (error instanceof FriendLeft) return { message: t().menu.friendLeft };
    if (error instanceof GameError) return { error: true, message: t().errors[error.message] };
    console.error(error);
    return { error: true, message: t().errors.unknown };
  } finally {
    camera.close();
    transport?.close();
    interrupted.remove();
    keepAwake(false);
    forgetCode();
    window.removeEventListener('pagehide', sayGoodbye);
    window.removeEventListener('beforeunload', askBeforeUnload);
    document.documentElement.classList.remove('connected');
  }
}
