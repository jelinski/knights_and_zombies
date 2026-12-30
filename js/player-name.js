/** What players can call themselves. Without a name, the game shows the fighter instead. */
export const MAX_NAME_LENGTH = 12;

/**
 * Makes a name safe to show, whether typed here or sent by the other player:
 * one short line without invisible characters.
 */
export function cleanName(value) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim();
  return [...text].slice(0, MAX_NAME_LENGTH).join('').trim();
}
