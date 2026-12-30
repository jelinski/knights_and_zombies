import { GameError } from '../game-error.js';
import { t } from '../language/index.js';
import { h, show } from './dom.js';
import { drawQr } from './qr.js';

/** After how many milliseconds without a connection the players get some advice. */
const PATIENCE = 10000;

const button = (text, onclick) => h('button', { type: 'button', onclick }, text);

/**
 * The screens that lead two players through connecting their phones.
 * @param onLeave  called when the player wants to go back to the menu
 */
export function createPairing(root, onLeave) {
  const texts = t().friend;

  /** @returns {{ status, actions }}  the parts that can change */
  function showScreen(instruction, {
    step, picture, message, action,
  } = {}) {
    const status = h('p', { class: 'notice', role: 'status' }, message);
    const actions = h('div', { class: 'actions' }, action, button(t().menu.back, onLeave));
    show(root, h(
      'section',
      { class: 'pairing' },
      h('div', { class: 'instructions' }, h('h1', {}, t().menu.playFriend), step ? h('p', { class: 'small' }, texts.step(step)) : null, h('p', { role: 'status' }, instruction)),
      picture,
      h('div', { class: 'progress' }, status, actions),
    ));
    return { status, actions };
  }

  return {
    allowCamera: () => showScreen(texts.allowCamera),
    prepare: () => showScreen(texts.preparing),

    /** Player 1 shows a link. Resolves when they want to scan the reply. */
    invitation: (link) => new Promise((resolve) => {
      showScreen(texts.showInvitation, {
        step: 1, picture: drawQr(link), message: texts.waiting, action: button(texts.scan, resolve),
      });
    }),

    /** Player 2 shows the reply. */
    reply: (code) => showScreen(texts.showReply, { step: 2, picture: drawQr(code), message: texts.keepOpen }),

    /**
     * Player 1 scans the reply.
     * @param check  gets every text the camera finds. Returns what this screen should
     *   resolve with, or nothing to go on, or throws a GameError to tell the player.
     * @returns  a promise for the result, or for null if the player wants to see the invitation again
     */
    scan: (camera, check) => new Promise((resolve) => {
      const finish = (result) => {
        camera.pause();
        resolve(result);
      };
      const { status } = showScreen(texts.scanReply, {
        step: 2, picture: h('div', { class: 'camera' }, camera.video), action: button(texts.showAgain, () => finish(null)),
      });
      camera.scan((text) => {
        try {
          const result = check(text);
          if (result) finish(result);
        } catch (error) {
          if (!(error instanceof GameError)) throw error;
          status.textContent = t().errors[error.message];
        }
      });
    }),

    /** Both codes are known. Resolves when the player does not want to wait any longer. */
    connecting: () => new Promise((resolve) => {
      const { status, actions } = showScreen(texts.connecting);
      setTimeout(() => {
        status.textContent = texts.notFound;
        actions.prepend(button(texts.tryAgain, resolve));
      }, PATIENCE);
    }),
  };
}
