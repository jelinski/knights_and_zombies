import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

/** Stands in for the browser. */
class FakeLock extends EventTarget {
  released = false;

  async release() {
    if (this.released) return;
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

const locks = [];
let refuse = false;
const page = Object.assign(new EventTarget(), { hidden: false });
globalThis.document = page;
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {
    wakeLock: {
      async request() {
        if (refuse) throw new Error('low battery');
        locks.push(new FakeLock());
        return locks.at(-1);
      },
    },
  },
});

const { keepAwake } = await import('../js/wake-lock.js');
const settle = () => new Promise((resolve) => { setImmediate(resolve); });
const awake = () => locks.filter((lock) => !lock.released).length;

describe('keeping the screen on', () => {
  beforeEach(() => {
    refuse = false;
    page.hidden = false;
  });
  afterEach(async () => {
    keepAwake(false);
    await settle();
    assert.equal(awake(), 0, 'the phone may sleep again');
  });

  test('comes back after the player has looked at another page', async () => {
    keepAwake(true);
    await settle();
    assert.equal(awake(), 1);
    // This is what browsers do when a page is out of sight.
    page.hidden = true;
    await locks.at(-1).release();
    page.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(awake(), 0);
    page.hidden = false;
    page.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(awake(), 1);
  });

  test('tries again with the next tap if the browser refuses', async () => {
    refuse = true;
    keepAwake(true);
    await settle();
    assert.equal(awake(), 0);
    refuse = false;
    window.dispatchEvent(new Event('click'));
    window.dispatchEvent(new Event('click'));
    await settle();
    assert.equal(awake(), 1);
  });

  test('ends even if the browser answers late', async () => {
    keepAwake(true);
    keepAwake(false);
    await settle();
    assert.equal(awake(), 0);
    window.dispatchEvent(new Event('click'));
    await settle();
    assert.equal(awake(), 0);
  });
});
