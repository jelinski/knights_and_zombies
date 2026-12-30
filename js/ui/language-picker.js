import { LANGUAGES, language, setLanguage, t } from '../language/index.js';
import { playSound } from '../sound/player.js';
import { h, icon } from './dom.js';

/** One flag per language. `onChange` has to draw the screen again. */
export function languagePicker(onChange) {
  return h('div', { class: 'languages', role: 'group', 'aria-label': t().menu.language }, Object.entries(LANGUAGES).map(([id, { name }]) => h(
    'button',
    {
      type: 'button',
      class: 'language',
      lang: id,
      title: name,
      'aria-label': name,
      'aria-pressed': String(id === language()),
      onclick: () => {
        setLanguage(id);
        playSound('pick');
        onChange();
      },
    },
    icon(`flag-${id}`),
  )));
}
