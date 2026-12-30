/**
 * Lets both players reveal a choice at the same time, over any transport.
 *
 * Each side first sends a hash of its choice (the commit) and shows the choice
 * itself only after the other side has committed too. Nobody can peek at the
 * opponent's plan, not even with a modified client. The random numbers used to
 * hide the choices are combined into a seed neither player controls.
 */
/** Goes up whenever the messages or the rules change, because old and new games cannot play together. */
export const PROTOCOL_VERSION = 4;

/** The message is the name of a text in `errors`, see js/language/. */
export class SessionError extends Error {}

/** Names of the decisions in a match. Both players have to use the same ones. */
export const decisionKey = {
  fighter: (match) => `match-${match}/fighter`,
  round: (match, round) => `match-${match}/round-${round}`,
};

const toHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function sha256(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export class Session {
  /**
   * @param transport  an open transport
   * @param seat       0 for player 1, 1 for player 2
   */
  constructor(transport, seat) {
    this.transport = transport;
    this.seat = seat;
    this.inbox = new Map();
    this.onPeerReady = () => {};
    /** Rejects when the session ends; never resolves. */
    this.ended = new Promise((resolve, reject) => { this.end = reject; });
    this.ended.catch(() => {});
    transport.onMessage = (message) => this.receive(message);
  }

  /** The slot a message with this type and key arrives in, no matter who is first. */
  slot(type, key) {
    const id = `${type}/${key}`;
    if (!this.inbox.has(id)) {
      const slot = {};
      slot.promise = new Promise((resolve) => { slot.resolve = resolve; });
      this.inbox.set(id, slot);
    }
    return this.inbox.get(id);
  }

  receive(message) {
    if (message.version !== PROTOCOL_VERSION) {
      this.end(new SessionError('version'));
      return;
    }
    if (message.type !== 'commit' && message.type !== 'reveal') return;
    // Only the first message counts, a promise ignores any later resolve().
    const slot = this.slot(message.type, message.key);
    slot.arrived = true;
    slot.resolve(message);
    if (message.type === 'commit') this.onPeerReady(message.key);
  }

  send(message) {
    this.transport.send({ version: PROTOCOL_VERSION, ...message });
  }

  /** Has the opponent already locked in a choice for this key? */
  peerIsReady(key) {
    return Boolean(this.inbox.get(`commit/${key}`)?.arrived);
  }

  /**
   * Swaps one choice with the opponent.
   * @param key    unique name of this decision, the same on both sides
   * @param value  any JSON-friendly value
   * @returns {Promise<{values: [any, any], seed: number}>} values in seat order
   */
  async exchange(key, value) {
    const nonce = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const peerSeat = 1 - this.seat;
    const wait = (type) => Promise.race([this.slot(type, key).promise, this.ended]);

    this.send({ type: 'commit', key, hash: await sha256([key, this.seat, value, nonce]) });
    const commit = await wait('commit');
    this.send({ type: 'reveal', key, value, nonce });
    const reveal = await wait('reveal');
    this.inbox.delete(`commit/${key}`);
    this.inbox.delete(`reveal/${key}`);

    if (commit.hash !== await sha256([key, peerSeat, reveal.value, reveal.nonce])) {
      throw new SessionError('changed');
    }
    const values = this.seat === 0 ? [value, reveal.value] : [reveal.value, value];
    const nonces = this.seat === 0 ? [nonce, reveal.nonce] : [reveal.nonce, nonce];
    return { values, seed: parseInt((await sha256(nonces)).slice(0, 8), 16) };
  }
}
