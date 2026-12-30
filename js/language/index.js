/**
 * All texts of the game, in the language of the player. The first choice is a
 * language picked in the menu, then what the browser asks for, then English.
 *
 * To add a language, copy en.js, translate it, add it to LANGUAGES, and paint a
 * flag for it in js/art/icons.js.
 */
import { recall, remember } from '../storage.js';
import en from './en.js';
import pl from './pl.js';

export const LANGUAGES = { en, pl };

/**
 * @param saved      what the player picked earlier, if anything
 * @param preferred  languages of the browser such as 'pl-PL', the favourite first
 */
export function findLanguage(saved, preferred) {
  if (Object.hasOwn(LANGUAGES, saved)) return saved;
  return preferred.map((tag) => tag.toLowerCase().split('-')[0]).find((id) => Object.hasOwn(LANGUAGES, id)) ?? 'en';
}

let current = findLanguage(recall('language'), globalThis.navigator?.languages ?? []);

export const language = () => current;

/** The texts in the current language. */
export const t = () => LANGUAGES[current];

/** Tells the browser about the language, for screen readers and the title of the tab. */
export function labelPage() {
  document.documentElement.lang = current;
  document.title = t().title;
}

export function setLanguage(id) {
  current = id;
  remember('language', id);
  labelPage();
}

/** Forward, back and the potion are the same for everybody. */
export function commandName(character, id) {
  return t().fighters[character].commands[id] ?? t().commands[id];
}
