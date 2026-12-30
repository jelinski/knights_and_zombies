/** The player wants to go back to the menu. */
export class PlayerLeft extends Error {}

/**
 * A way out of whatever the player is waiting for: leave() makes everything that
 * is wrapped in orLeave() stop with PlayerLeft.
 */
export function createExit() {
  let leave;
  const left = new Promise((resolve, reject) => { leave = () => reject(new PlayerLeft()); });
  left.catch(() => {});
  return { leave, orLeave: (promise) => Promise.race([promise, left]) };
}
