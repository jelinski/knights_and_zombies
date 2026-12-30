/** Whether the player wants potions and auras in their matches. The browser remembers it. */
import { recall, remember } from './storage.js';

let enabled = recall('extras') !== 'off';

export const extrasEnabled = () => enabled;

export function setExtras(on) {
  enabled = on;
  remember('extras', on ? 'on' : 'off');
}
