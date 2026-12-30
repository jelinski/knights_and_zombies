/** Remembers settings in the browser. Does nothing where storage is blocked. */
const PREFIX = 'knights-and-zombies/';

export function recall(name) {
  try {
    return window.localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}

export function remember(name, value) {
  try {
    window.localStorage.setItem(PREFIX + name, value);
  } catch {
    // The setting is only lost on the next visit.
  }
}
