/**
 * A direct connection between two browsers (WebRTC), without a server that
 * passes the messages on.
 *
 * Player 1 calls invite() and shows the code to player 2, who calls join() with
 * it. That gives a second code, the reply, for accept() of player 1. Then the
 * two browsers look for a way to each other.
 */
import { GameError } from '../game-error.js';
import { encodePairing } from './pairing-code.js';

/** Only tells a browser which address it has on the internet. Without it, both have to be in the same network. */
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
/** How long to look for addresses, in milliseconds. Usually it takes much less. */
const SEARCH_LIMIT = 3000;
/** How often to try the addresses of the other player again while there is no connection. */
const RETRY_INTERVAL = 4000;

export class WebRtcTransport {
  constructor() {
    if (!globalThis.RTCPeerConnection) throw new GameError('unsupported');
    this.onMessage = () => {};
    /** Called when the other player has left. */
    this.onClose = () => {};
    /** Called with false when the connection is interrupted, and with true once it is back. */
    this.onConnection = () => {};
    this.candidates = [];

    this.connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    // Both sides know the channel in advance, so nobody has to announce it.
    this.channel = this.connection.createDataChannel('game', { negotiated: true, id: 0 });
    /** Resolves as soon as messages can be sent. */
    this.opened = new Promise((resolve) => { this.channel.onopen = resolve; });
    this.channel.onclose = () => this.onClose();
    this.channel.onmessage = ({ data }) => this.receive(data);
    this.connection.onconnectionstatechange = () => this.onConnection(this.connection.connectionState === 'connected');
    /**
     * Resolves for player 1 when player 2 has read the invitation: their browser
     * starts to knock, although it cannot be let in before the reply is known.
     */
    this.knocked = new Promise((resolve) => {
      this.connection.oniceconnectionstatechange = () => {
        if (this.connection.iceConnectionState === 'checking') resolve();
      };
    });
  }

  /** Player 1: returns the code for the other player. */
  async invite() {
    await this.describe();
    return encodePairing(this.connection.localDescription.sdp);
  }

  /**
   * Player 2: returns the reply to an invitation.
   * @param invitation  from decodePairing()
   */
  async join(invitation) {
    await this.connection.setRemoteDescription({ type: 'offer', sdp: invitation.sdp });
    await this.describe();
    this.keepTrying(invitation.candidates);
    return encodePairing(this.connection.localDescription.sdp, invitation.id);
  }

  /**
   * Player 1: takes the reply. `opened` tells when the players are connected.
   * @param reply  from decodePairing()
   */
  async accept(reply) {
    await this.connection.setRemoteDescription({ type: 'answer', sdp: reply.sdp });
    this.keepTrying(reply.candidates);
  }

  /** Makes the browser describe itself, including its addresses. */
  async describe() {
    const { connection } = this;
    await connection.setLocalDescription();
    await new Promise((resolve) => {
      const check = () => { if (connection.iceGatheringState === 'complete') resolve(); };
      connection.onicegatheringstatechange = check;
      setTimeout(resolve, SEARCH_LIMIT);
      check();
    });
  }

  /**
   * Browsers give up after about 15 seconds, but the other player may need longer to
   * scan a code, or may have left the page for a moment.
   */
  keepTrying(candidates) {
    let attempt = 0;
    this.timer = setInterval(() => {
      if (this.connection.connectionState === 'connected') return;
      attempt += 1;
      candidates.forEach((candidate) => {
        // Browsers ignore an address they have already tried, unless it comes with a new id.
        const again = candidate.replace(' ', `r${attempt} `);
        this.connection.addIceCandidate({ candidate: again, sdpMid: '0' }).catch(() => {});
      });
    }, RETRY_INTERVAL);
  }

  send(message) {
    if (this.channel.readyState === 'open') this.channel.send(JSON.stringify(message));
  }

  receive(data) {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    this.onMessage(message);
  }

  close() {
    clearInterval(this.timer);
    this.onClose = () => {};
    this.onConnection = () => {};
    this.connection.close();
  }
}
