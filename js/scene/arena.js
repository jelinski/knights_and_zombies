/**
 * The animated stage. It never decides anything about the match: it receives
 * the report of a round from the engine and acts it out.
 */
import * as Phaser from 'phaser';
import { POTIONS, getCommand } from '../engine/characters.js';
import { RULES, maxHp } from '../engine/engine.js';
import { FLOOR, VIEW, paintBackground } from '../art/backgrounds.js';
import { FRAME, fighterSheet } from '../art/fighters.js';
import { glowSheet } from '../art/glow.js';
import { Pixels } from '../art/pixels.js';
import { paintText } from '../art/lettering.js';
import {
  blockSound, hitSound, moveSound, swingSound,
} from '../sound/cues.js';
import { t } from '../language/index.js';
import { playSound } from '../sound/player.js';

const TILE = 47;
const SLOT_TIME = 1050;
/** How far a weapon reaches without taking a step. */
const REACH = 52;

const AURA_COLORS = { fury: 0xff5a3c, stone: 0x8fc4ff, vigor: 0xffe04a };
const POTION_COLORS = { healing: 0xff5a7d, rage: 0xf2832a, stone: 0xb5ada0 };

/** Things floating through the air of each arena. */
const AMBIENT = {
  knight: { tint: 0xffe0a0, speedX: { min: 4, max: 14 }, speedY: { min: -6, max: 2 }, frequency: 420 },
  zombie: { tint: 0xb8f06a, speedX: { min: -6, max: 6 }, speedY: { min: -6, max: 4 }, frequency: 260 },
  mage: { tint: 0xffe9a8, speedX: { min: -3, max: 3 }, speedY: { min: -5, max: 2 }, frequency: 240 },
  thief: { tint: 0xc9e07a, speedX: { min: -16, max: -4 }, speedY: { min: 8, max: 18 }, frequency: 240 },
  orc: { tint: 0xffa04a, speedX: { min: -8, max: 8 }, speedY: { min: -30, max: -12 }, frequency: 110 },
};

const tileX = (tile) => VIEW.width / 2 + (tile - (RULES.tiles - 1) / 2) * TILE;

class ArenaScene extends Phaser.Scene {
  constructor(onReady) {
    super('arena');
    this.onReady = onReady;
  }

  create() {
    const dot = new Pixels(2, 2).rect(0, 0, 2, 2, '#ffffff');
    this.textures.addCanvas('dot', dot.canvas);
    const ball = new Pixels(13, 9);
    ball.ellipse(8, 4, 4, 4, (dx, dy) => (dx * dx + dy * dy < 0.25 ? '#fff2a8' : dx * dx + dy * dy < 0.6 ? '#ffb13a' : '#f2632a'))
      .rect(0, 3, 5, 1, '#ffb13a').rect(1, 5, 4, 1, '#f2632a');
    this.textures.addCanvas('fireball', ball.canvas);
    this.fighters = [];
    /** What shows the aura of each fighter: { glow, sparks }, or null without one. */
    this.auras = [null, null];
    /** No shaking and flashing for people who asked their device for less motion. */
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.onReady(this);
  }

  /* ------------------------------------------------------------ helpers */

  wait(ms) {
    return new Promise((resolve) => { this.time.delayedCall(ms, resolve); });
  }

  tween(config) {
    return new Promise((resolve) => { this.tweens.add({ ...config, onComplete: resolve }); });
  }

  /** Loads the pictures of a fighter once and returns the texture key. */
  prepareFighter(id, variant) {
    const key = `${id}-${variant}`;
    if (!this.textures.exists(key)) {
      const { canvas, animations } = fighterSheet(id, variant);
      const texture = this.textures.addCanvas(key, canvas);
      for (let i = 0; i * FRAME.width < canvas.width; i += 1) {
        texture.add(i, 0, i * FRAME.width, 0, FRAME.width, FRAME.height);
      }
      for (const [name, { first, count, fps, loop }] of Object.entries(animations)) {
        this.anims.create({
          key: `${key}:${name}`,
          frames: Array.from({ length: count }, (_, i) => ({ key, frame: first + i })),
          frameRate: fps,
          repeat: loop ? -1 : 0,
        });
      }
    }
    return key;
  }

  play(who, name, startFrame = 0) {
    const fighter = this.fighters[who];
    fighter.sprite.play({ key: `${fighter.key}:${name}`, startFrame });
  }

  hasAnimation(who, name) {
    return this.anims.exists(`${this.fighters[who].key}:${name}`);
  }

  /** Direction a fighter faces: 1 is right, -1 is left. */
  facing(who) {
    return who === 0 ? 1 : -1;
  }

  floatText(x, y, text, color, scale = 2) {
    const key = `text:${text}:${color}:${scale}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paintText(text, color, scale));
    const image = this.add.image(Math.round(x), y, key).setDepth(20);
    this.tweens.add({ targets: image, y: y - 16, duration: 750, ease: 'Cubic.Out' });
    this.tweens.add({ targets: image, alpha: 0, delay: 650, duration: 250, onComplete: () => image.destroy() });
  }

  overHead(who, text, color, scale) {
    this.floatText(this.fighters[who].sprite.x, FLOOR - 62, text, color, scale);
  }

  burst(x, y, tint, count, speed = 70) {
    const emitter = this.add.particles(x, y, 'dot', {
      tint, speed: { min: speed * 0.3, max: speed }, lifespan: { min: 200, max: 450 }, gravityY: 120, scale: { start: 1, end: 0.5 }, emitting: false,
    }).setDepth(15);
    emitter.explode(count);
    this.time.delayedCall(600, () => emitter.destroy());
  }

  /* -------------------------------------------------------------- setup */

  /** Builds the stage for a new match. */
  show(state, seat) {
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.children.removeAll(true);
    this.auras = [null, null];

    const background = `background:${state.background}`;
    if (!this.textures.exists(background)) this.textures.addCanvas(background, paintBackground(state.background));
    this.add.image(0, 0, background).setOrigin(0);
    for (let tile = 0; tile < RULES.tiles; tile += 1) {
      this.add.rectangle(tileX(tile), FLOOR + 5, TILE - 5, 3, 0xffffff, 0.2);
    }

    const mirror = state.fighters[0].character === state.fighters[1].character;
    this.fighters = state.fighters.map((fighter, who) => {
      const key = this.prepareFighter(fighter.character, mirror && who === 1 ? 1 : 0);
      const x = tileX(fighter.pos);
      const shadow = this.add.ellipse(x, FLOOR + 1, 34, 6, 0x000000, 0.35);
      const sprite = this.add.sprite(x, FLOOR, key, 0).setDepth(5);
      sprite.setOrigin(FRAME.x / FRAME.width, FRAME.y / FRAME.height);
      if (who === 1) sprite.setFlipX(true).setOrigin(1 - FRAME.x / FRAME.width, FRAME.y / FRAME.height);
      return { key, sprite, shadow };
    });
    this.fighters.forEach((fighter, who) => this.play(who, 'idle'));

    const { sprite } = this.fighters[seat];
    this.marker = this.add.image(sprite.x, FLOOR - 66, this.markerTexture()).setDepth(18);
    this.tweens.add({ targets: this.marker, y: FLOOR - 69, duration: 450, yoyo: true, repeat: -1 });
    this.seat = seat;

    this.add.particles(0, 0, 'dot', {
      ...AMBIENT[state.background],
      x: { min: 0, max: VIEW.width },
      y: { min: state.background === 'thief' ? 0 : 50, max: FLOOR },
      lifespan: 4000,
      scale: 0.5,
      alpha: { start: 0.8, end: 0 },
    }).setDepth(2);
  }

  markerTexture() {
    const word = t().shouts.you;
    const key = `marker:${word}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paintText(word, '#ffd84a', 2));
    return key;
  }

  update() {
    this.fighters.forEach(({ sprite, shadow }) => { shadow.x = sprite.x; });
    // The glow copies every move of its fighter.
    this.auras.forEach((aura, who) => {
      if (!aura) return;
      const { sprite } = this.fighters[who];
      aura.glow.setPosition(sprite.x, sprite.y).setAngle(sprite.angle).setDepth(sprite.depth - 0.5).setFrame(sprite.frame.name);
    });
    if (this.marker) this.marker.x = Math.round(this.fighters[this.seat].sprite.x);
  }

  /** Paints the glow of a fighter once and returns the texture key. */
  prepareGlow(key) {
    const glowKey = `${key}:glow`;
    if (!this.textures.exists(glowKey)) {
      const canvas = glowSheet(this.textures.get(key).getSourceImage(), FRAME.width);
      const texture = this.textures.addCanvas(glowKey, canvas);
      for (let i = 0; i * FRAME.width < canvas.width; i += 1) {
        texture.add(i, 0, i * FRAME.width, 0, FRAME.width, FRAME.height);
      }
    }
    return glowKey;
  }

  /** Makes a fighter glow in the color of an aura. With null it stops. */
  setAura(who, id) {
    const old = this.auras[who];
    if (old) {
      this.tweens.killTweensOf(old.glow);
      old.glow.destroy();
      old.sparks.destroy();
    }
    this.auras[who] = null;
    if (!id) return;

    const { key, sprite } = this.fighters[who];
    const tint = AURA_COLORS[id];
    const glow = this.add.image(sprite.x, sprite.y, this.prepareGlow(key), sprite.frame.name)
      .setOrigin(sprite.originX, sprite.originY).setFlipX(sprite.flipX).setTint(tint);
    if (!this.calm) this.tweens.add({ targets: glow, alpha: { from: 1, to: 0.45 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const sparks = this.add.particles(0, 0, 'dot', {
      tint, x: { min: -16, max: 16 }, y: { min: -8, max: 2 }, speedY: { min: -45, max: -20 }, lifespan: 900, frequency: 90, scale: { start: 1, end: 0.5 }, alpha: { start: 0.9, end: 0 },
    }).setDepth(4);
    sparks.startFollow(sprite);
    this.auras[who] = { glow, sparks };
  }

  /* ------------------------------------------------------------- acting */

  /**
   * Acts out a round.
   * @param slots      the slot reports of resolveRound()
   * @param before     fighters as they were when the round started
   * @param onSlot     (index) a slot begins
   * @param onFighter  (who, fighter) the numbers of a fighter changed on screen
   */
  async playRound(slots, before, { onSlot, onFighter }) {
    this.marker.setVisible(false);
    let shown = before;
    for (let i = 0; i < slots.length; i += 1) {
      onSlot(i);
      await this.playSlot(slots[i], shown, onFighter);
      shown = slots[i].fighters;
    }
    this.marker.setVisible(true);
  }

  async playSlot(slot, before, onFighter) {
    const started = this.time.now;
    const commands = slot.actions.map((action, who) => getCommand(slot.fighters[who].character, action.command));
    const ofType = (type) => slot.events.filter((event) => event.type === type);

    commands.forEach((command, who) => {
      onFighter(who, { ...before[who], energy: slot.fighters[who].energy, potion: slot.fighters[who].potion });
      if (command.kind === 'block') this.play(who, 'block');
      if (slot.actions[who].windup) {
        this.play(who, 'windup');
        playSound('windup');
      }
    });

    const potions = ofType('potion');
    if (potions.length) await this.drink(potions, before, slot, onFighter);

    if (ofType('clash').length) this.time.delayedCall(150, () => playSound('bump'));
    const moves = ofType('move');
    if (moves.length) await Promise.all(moves.map((move) => this.move(move, commands[move.who])));

    for (const { who } of ofType('poison')) {
      playSound('poison');
      this.overHead(who, '-1', '#b8f06a');
      this.burst(this.fighters[who].sprite.x, FLOOR - 26, 0x8fd14a, 7, 40);
    }

    const strikes = ofType('strike');
    await Promise.all(strikes.map((event) => this.strike(event, commands, slot, onFighter)));
    slot.fighters.forEach((fighter, who) => onFighter(who, fighter));

    await Promise.all(ofType('push').map(({ who, to }) => (
      this.tween({ targets: this.fighters[who].sprite, x: tileX(to), duration: 180, ease: 'Cubic.Out' })
    )));

    const fallen = slot.fighters.map((fighter) => fighter.hp <= 0);
    if (fallen[0] || fallen[1]) {
      await Promise.all(fallen.map((down, who) => (down ? this.fall(who) : null)));
      return;
    }
    await this.wait(Math.max(120, SLOT_TIME - (this.time.now - started)));
    slot.actions.forEach((action, who) => { if (!action.windup) this.play(who, 'idle'); });
  }

  async drink(events, before, slot, onFighter) {
    events.forEach(({ who }) => this.play(who, 'potion'));
    playSound('drink');
    await this.wait(420);
    events.forEach(({ who, potion }) => {
      const { heal, damage } = POTIONS[potion];
      playSound(potion);
      this.burst(this.fighters[who].sprite.x, FLOOR - 30, POTION_COLORS[potion], 16);
      this.overHead(who, heal ? `+${heal}` : damage ? t().shouts.rage : t().shouts.stone, heal ? '#ff8fa6' : '#ffd08a');
      if (heal) {
        const hp = Math.min(maxHp(before[who]), before[who].hp + heal);
        onFighter(who, { ...before[who], hp, energy: slot.fighters[who].energy, potion: null });
      }
    });
    await this.wait(260);
  }

  async move({ who, from, to }, command) {
    const { sprite } = this.fighters[who];
    playSound(moveSound(command));
    if (command.kind === 'dodge') {
      this.play(who, 'dodge');
      this.tweens.add({ targets: sprite, y: FLOOR - 16, duration: 150, yoyo: true, ease: 'Quad.Out' });
      await this.tween({ targets: sprite, x: tileX(to), duration: 300, ease: 'Quad.Out' });
      return;
    }
    if (command.kind === 'attack') {
      // A dash: keep the first frames of the attack while sliding in.
      this.play(who, 'special');
      sprite.anims.pause();
      this.burst(sprite.x, FLOOR - 4, 0xd9cdb0, 8, 40);
      await this.tween({ targets: sprite, x: tileX(to), duration: 170, ease: 'Quad.In' });
      return;
    }
    this.play(who, 'walk');
    if (from === to) {
      const way = Math.sign(command.step) * this.facing(who);
      await this.tween({ targets: sprite, x: sprite.x + way * 7, duration: 170, yoyo: true });
    } else {
      await this.tween({ targets: sprite, x: tileX(to), duration: 380 });
    }
    this.play(who, 'idle');
  }

  async strike({ who, result, damage, poisoned }, commands, slot, onFighter) {
    const target = 1 - who;
    const attack = commands[who];
    const { sprite } = this.fighters[who];
    const victim = this.fighters[target].sprite;
    const way = this.facing(who);
    const landed = result !== 'miss';

    sprite.setDepth(6);
    this.play(who, attack.id === 'attack' ? 'attack' : 'special');
    playSound(swingSound(attack));
    const gap = Math.abs(victim.x - sprite.x) - REACH;
    if (landed && gap > 0 && !attack.projectile) {
      this.tweens.add({ targets: sprite, x: sprite.x + way * gap, duration: 170, yoyo: true, hold: 160 });
    }
    await this.wait(210);
    if (attack.projectile) await this.throwFireball(sprite, victim, way, result);

    const x = victim.x - way * 12;
    if (result === 'miss') this.floatText(sprite.x + way * 40, FLOOR - 40, t().shouts.miss, '#c9c3dc');
    if (result === 'dodged') this.overHead(target, t().shouts.dodge, '#6fe3ff');
    if (result === 'blocked') {
      playSound(blockSound(slot.fighters[target].character));
      this.overHead(target, damage ? `${t().shouts.block} -${damage}` : t().shouts.block, '#dfe8f8');
      this.burst(x, FLOOR - 28, 0xffe9a8, 12, 90);
    }
    if (result === 'hit') {
      playSound(hitSound(attack));
      this.overHead(target, `-${damage}`, '#ff6b5a');
      this.burst(x, FLOOR - 28, poisoned ? 0x8fd14a : 0xff6b4a, 8 + damage * 3, 90);
      victim.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(80, () => victim.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
      // Whoever is swinging keeps swinging, everybody else flinches.
      if (commands[target].kind !== 'attack' || slot.actions[target].windup) this.play(target, 'hurt');
      if (!this.calm) this.cameras.main.shake(110 + damage * 15, 0.002 + damage * 0.0012);
    }
    if (landed) onFighter(target, slot.fighters[target]);
    await this.wait(330);
    sprite.setDepth(5);
    if (result === 'hit' && slot.actions[target].windup && this.hasAnimation(target, 'windup')) {
      this.play(target, 'windup');
    }
  }

  async throwFireball(from, victim, way, result) {
    const ball = this.add.image(from.x + way * 40, FLOOR - 32, 'fireball').setDepth(12).setFlipX(way < 0);
    const trail = this.add.particles(0, 0, 'dot', {
      tint: [0xffb13a, 0xf2632a], speed: { min: 5, max: 25 }, lifespan: 300, frequency: 18, scale: { start: 1, end: 0.5 },
    }).setDepth(11);
    trail.startFollow(ball);
    const passes = result === 'miss' || result === 'dodged';
    const x = passes ? VIEW.width / 2 + way * (VIEW.width / 2 + 20) : victim.x - way * 8;
    const duration = Math.max(90, Math.abs(x - ball.x) * 2.2);
    // At point-blank the ball goes over the head of the opponent.
    const y = result === 'miss' ? FLOOR - 85 : ball.y;
    await this.tween({ targets: ball, x, y, duration });
    ball.destroy();
    trail.stop();
    this.time.delayedCall(350, () => trail.destroy());
  }

  async fall(who) {
    this.play(who, 'hurt');
    const { sprite, shadow } = this.fighters[who];
    this.tweens.add({ targets: shadow, scaleX: 1.6, duration: 450 });
    this.time.delayedCall(160, () => playSound('fall'));
    await this.tween({ targets: sprite, angle: -88 * this.facing(who), y: FLOOR - 4, duration: 450, ease: 'Bounce.Out' });
  }

  async suddenDeath(damage, fighters, onFighter) {
    playSound('bell');
    if (!this.calm) {
      this.cameras.main.flash(300, 160, 20, 40);
      this.cameras.main.shake(300, 0.006);
    }
    fighters.forEach((fighter, who) => {
      this.overHead(who, `-${damage}`, '#ff6b5a');
      onFighter(who, fighter);
    });
    await this.wait(700);
    await Promise.all(fighters.map((fighter, who) => (fighter.hp <= 0 ? this.fall(who) : null)));
  }

  /** The last picture of a match. */
  celebrate(winner) {
    this.marker.setVisible(false);
    this.fighters.forEach((_, who) => this.setAura(who, null));
    if (winner === 0 || winner === 1) this.play(winner, 'win');
  }
}

/** Starts Phaser inside an element and resolves with the scene once it can be used. */
export function createArena(parent) {
  return new Promise((resolve) => {
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: VIEW.width,
      height: VIEW.height,
      pixelArt: true,
      roundPixels: true,
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      // The stylesheet stretches the canvas, so moving it around the page needs no extra care.
      scale: { mode: Phaser.Scale.NONE },
      scene: new ArenaScene(resolve),
    });
    game.canvas?.setAttribute('aria-hidden', 'true');
  });
}
