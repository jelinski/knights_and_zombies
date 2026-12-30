/** The camera of the player, and the search for QR codes in what it sees. */
import { GameError } from '../game-error.js';
import { h } from './dom.js';
import { readQr } from './qr.js';

/** The largest picture that is searched, in pixels. More would only take longer. */
const MAX_SIZE = 1080;
/** The break between two pictures in milliseconds, so that the page stays responsive. */
const BREAK = 80;
/**
 * How far the pictures are turned before they are searched, one after the other. If a code
 * cannot be read from one angle, it nearly always can from another.
 */
const TURNS = [0, 45, 90, 135];

const PROBLEMS = {
  NotAllowedError: 'cameraBlocked',
  NotFoundError: 'noCamera',
  OverconstrainedError: 'noCamera',
};

export class Camera {
  constructor() {
    this.video = h('video', { playsinline: true, autoplay: true, muted: true });
    this.video.muted = true;
    this.canvas = document.createElement('canvas');
    this.context = this.canvas.getContext('2d', { willReadFrequently: true });
    this.looks = 0;
  }

  /** Turns the camera on, unless it is on already. The browser asks the player for permission. */
  async open() {
    if (this.stream?.active) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new GameError('unsupported');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        // The camera on the back of a phone, or any other if there is none.
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
    } catch (error) {
      console.warn(error);
      throw new GameError(PROBLEMS[error.name] ?? 'cameraBusy');
    }
    if (this.closed) this.close();
    this.video.srcObject = this.stream;
    // People expect to see themselves like in a mirror.
    const { facingMode } = this.stream.getVideoTracks()[0].getSettings();
    this.video.classList.toggle('mirrored', facingMode !== 'environment');
  }

  /** Calls onText for every QR code the camera sees, until pause() or close(). */
  scan(onText) {
    this.pause();
    // Browsers stop a video that is taken off the page.
    this.video.play().catch(() => {});
    const look = () => {
      this.timer = setTimeout(look, BREAK);
      const text = this.read();
      if (text) onText(text);
    };
    look();
  }

  pause() {
    clearTimeout(this.timer);
  }

  /** The text of a QR code in the middle of the picture, which is the part the player sees, or null. */
  read() {
    const { video, canvas, context } = this;
    const side = Math.min(video.videoWidth, video.videoHeight);
    if (!side) return null;
    const size = Math.min(side, MAX_SIZE);
    if (canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const turn = TURNS[this.looks % TURNS.length];
    this.looks += 1;
    // A bit smaller when it stands on a corner, so that less of it is cut off.
    const drawn = turn % 90 ? size * 0.9 : size;
    context.fillStyle = '#808080';
    context.fillRect(0, 0, size, size);
    context.translate(size / 2, size / 2);
    context.rotate((turn * Math.PI) / 180);
    context.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, -drawn / 2, -drawn / 2, drawn, drawn);
    context.resetTransform();
    return readQr(context.getImageData(0, 0, size, size));
  }

  close() {
    this.closed = true;
    this.pause();
    this.stream?.getTracks().forEach((track) => track.stop());
  }
}
