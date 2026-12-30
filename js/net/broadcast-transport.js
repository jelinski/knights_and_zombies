/**
 * DEVELOPMENT ONLY: connects two windows of the same browser.
 *
 * A transport is anything that has:
 *   start()               begin looking for the other player
 *   send(message)         deliver a JSON-friendly object to the other player
 *   close()               leave
 *   onOpen()              called when the other player is there
 *   onMessage(message)    called for every message, in order
 *   onClose(reason)       called when the other player is gone ('left') or
 *                         when this seat is already used elsewhere ('taken')
 *
 * The WebRTC version only has to offer the same methods on top of a data
 * channel; nothing else in the game knows how messages travel.
 */
export class BroadcastTransport {
  constructor(room, seat) {
    this.id = Math.random().toString(36).slice(2);
    this.seat = seat;
    this.peer = null;
    this.onOpen = () => {};
    this.onMessage = () => {};
    this.onClose = () => {};
    this.channel = new BroadcastChannel(`knights-and-zombies:${room}`);
    this.channel.onmessage = (event) => this.receive(event.data);
  }

  start() {
    this.post('hello');
  }

  send(message) {
    this.post('data', { to: this.peer, message });
  }

  close() {
    if (!this.channel) return;
    this.post('bye');
    this.peer = null;
    this.channel.close();
    this.channel = null;
  }

  post(type, extra) {
    this.channel.postMessage({ type, from: this.id, seat: this.seat, ...extra });
  }

  connect(peer) {
    this.peer = peer;
    this.onOpen();
  }

  receive({ type, from, seat, to, message }) {
    if (to && to !== this.id) return;
    if (type === 'hello') {
      if (seat === this.seat) {
        this.post('taken', { to: from });
      } else if (!this.peer) {
        this.post('welcome', { to: from });
        this.connect(from);
      }
    } else if (type === 'welcome') {
      if (!this.peer) this.connect(from);
    } else if (type === 'taken') {
      if (!this.peer) this.onClose('taken');
    } else if (from === this.peer) {
      if (type === 'data') this.onMessage(message);
      if (type === 'bye') {
        this.peer = null;
        this.onClose('left');
      }
    }
  }
}
