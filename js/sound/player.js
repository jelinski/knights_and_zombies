/**
 * Plays sound effects and music in the browser.
 *
 * Most browsers only allow sound after the player has touched the page. Until
 * then everything is prepared, and starts with the first click, tap or key.
 */
import { recall, remember } from '../storage.js';
import { EFFECT_NAMES, renderEffect } from './effects.js';
import { renderTheme } from './music.js';
import { RATE } from './samples.js';

/** What can be heard, in the order the sound button goes through. */
export const SOUND_MODES = { all: 'on', effects: 'effects only', off: 'off' };

const EFFECTS_VOLUME = 0.75;
const MUSIC_VOLUME = 0.35;

let mode = Object.hasOwn(SOUND_MODES, recall('sound')) ? recall('sound') : 'all';
let context = null;
let effectsOut = null;
let musicOut = null;
const effects = new Map();
/** The piece the match asks for, also while the music is switched off. */
let wanted = null;
let intense = false;
let playing = null;
/** Finished pieces: the menu and the latest arena. Each takes about 10 megabytes. */
const rendered = new Map();

const pause = () => new Promise((resolve) => { setTimeout(resolve); });

function toBuffer(data) {
  const buffer = context.createBuffer(1, data.length, RATE);
  buffer.copyToChannel(data, 0);
  return buffer;
}

function createVolume(value, target) {
  const node = context.createGain();
  node.gain.value = value;
  node.connect(target);
  return node;
}

async function start() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  context = new AudioContext();
  // Keeps several loud hits at once from distorting.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 6;
  limiter.release.value = 0.15;
  limiter.connect(context.destination);
  effectsOut = createVolume(EFFECTS_VOLUME, limiter);
  musicOut = createVolume(MUSIC_VOLUME, limiter);
  updateMusic();
  for (const name of EFFECT_NAMES) {
    effects.set(name, toBuffer(renderEffect(name)));
    await pause();
  }
}

/** Gets the sound going, but only while somebody can hear it and wants to. */
export function wake() {
  if (mode === 'off' || document.hidden) {
    context?.suspend().catch(() => {});
    return;
  }
  if (!context) start();
  if (context && context.state !== 'running') context.resume().catch(() => {});
}

['click', 'touchend', 'keydown'].forEach((type) => window.addEventListener(type, wake, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (context) wake(); });

export function playSound(name) {
  const buffer = effects.get(name);
  if (!buffer || mode === 'off' || context.state !== 'running') return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  // Never exactly the same twice, like real steps and hits.
  if (!['win', 'lose', 'draw'].includes(name)) source.playbackRate.value = 0.95 + Math.random() * 0.1;
  source.connect(effectsOut);
  source.start();
}

function fade(node, value, seconds) {
  node.gain.cancelScheduledValues(context.currentTime);
  node.gain.setTargetAtTime(value, context.currentTime, seconds / 3);
}

async function updateMusic() {
  const theme = mode === 'all' ? wanted : null;
  if (!context || (playing?.theme ?? null) === theme) return;
  if (playing?.volume) {
    const { volume, sources } = playing;
    fade(volume, 0, 0.5);
    sources.forEach((source) => source.stop(context.currentTime + 0.8));
  }
  playing = theme && { theme };
  if (!theme) return;

  const current = playing;
  if (!rendered.has(theme)) {
    [...rendered.keys()].filter((name) => name !== 'menu').forEach((name) => rendered.delete(name));
    rendered.set(theme, renderTheme(theme).then(({ calm, action }) => [calm, action].map(toBuffer)));
  }
  const [calm, action] = await rendered.get(theme);
  if (playing !== current) return;
  current.volume = createVolume(1, musicOut);
  current.action = createVolume(intense ? 1 : 0, current.volume);
  const at = context.currentTime + 0.05;
  current.sources = [[calm, current.volume], [action, current.action]].map(([buffer, target]) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(target);
    source.start(at);
    return source;
  });
}

/**
 * Starts a piece of music, or lets it go on if it is already playing.
 * @param theme  'menu' or the name of an arena
 */
export function playMusic(theme) {
  wanted = theme;
  intense = theme === 'menu';
  updateMusic();
}

export function stopMusic() {
  wanted = null;
  updateMusic();
}

/** Turns the drums on while a round is acted out, and off while the players plan. */
export function setIntensity(value) {
  intense = value;
  if (playing?.action) fade(playing.action, value ? 1 : 0, value ? 0.3 : 1.2);
}

export const soundMode = () => mode;

/** @param keep  false if the choice is only for this window */
export function setSoundMode(value, { keep = true } = {}) {
  mode = value;
  if (keep) remember('sound', value);
  if (context || value !== 'off') wake();
  updateMusic();
}
