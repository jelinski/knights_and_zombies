/** Keeps the screen on, because a phone that falls asleep loses the connection to the other player. */
let wanted = false;
let requested = false;
let lock = null;

async function request() {
  if (!wanted || requested || document.hidden || !navigator.wakeLock) return;
  requested = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    // The browser takes it back whenever the player looks at another page.
    lock.addEventListener('release', () => { requested = false; });
    if (!wanted) lock.release();
  } catch {
    // Not now, for example because the battery is low. The next tap tries again.
    requested = false;
  }
}

document.addEventListener('visibilitychange', request);
window.addEventListener('click', request);

export function keepAwake(on) {
  wanted = on;
  if (on) request();
  else if (requested) lock?.release();
}
