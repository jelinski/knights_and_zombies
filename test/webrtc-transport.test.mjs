import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePairing } from '../js/net/pairing-code.js';
import { WebRtcTransport } from '../js/net/webrtc-transport.js';

/** Stands in for the browser, which does not exist in these tests. Real connections were tried in real browsers. */
class FakeConnection {
  static count = 0;

  constructor() {
    FakeConnection.count += 1;
    this.port = 5000 + FakeConnection.count;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.iceGatheringState = 'new';
    this.tried = [];
    this.channel = { readyState: 'connecting', sent: [], send(data) { this.sent.push(data); } };
  }

  createDataChannel(name, options) {
    this.options = options;
    return this.channel;
  }

  async setLocalDescription() {
    const print = Array(32).fill(this.port.toString(16).slice(-2).padStart(2, '0')).join(':');
    this.localDescription = {
      sdp: [`a=ice-ufrag:u${this.port}`, 'a=ice-pwd:abcdefghijklmnopqrstuvwx', `a=fingerprint:sha-256 ${print}`, `a=candidate:1 1 udp 5 192.0.2.1 ${this.port} typ host`, `a=candidate:2 1 udp 4 203.0.113.7 ${this.port} typ srflx raddr 0.0.0.0 rport 0`].join('\r\n'),
    };
    if (!FakeConnection.slow) this.iceGatheringState = 'complete';
  }

  async setRemoteDescription(description) {
    this.remoteDescription = description;
  }

  async addIceCandidate({ candidate }) {
    this.tried.push(candidate);
  }

  become(state) {
    this.connectionState = state;
    this.onconnectionstatechange();
  }

  close() {
    this.closed = true;
    this.channel.onclose();
  }
}

/** Lets promises that are already settled continue. */
const settle = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

describe('connection to a friend', () => {
  beforeEach((t) => {
    globalThis.RTCPeerConnection = FakeConnection;
    FakeConnection.slow = false;
    t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  });
  afterEach(() => { delete globalThis.RTCPeerConnection; });

  test('two codes tell both browsers about each other', async () => {
    const [one, two] = [new WebRtcTransport(), new WebRtcTransport()];
    const invitation = decodePairing(await one.invite());
    const reply = decodePairing(await two.join(invitation));
    assert.equal(reply.replyTo, invitation.id);
    await one.accept(reply);
    assert.equal(two.connection.remoteDescription.type, 'offer');
    assert.ok(two.connection.remoteDescription.sdp.includes(`a=ice-ufrag:u${one.connection.port}`));
    assert.equal(one.connection.remoteDescription.type, 'answer');
    assert.ok(one.connection.remoteDescription.sdp.includes(`a=ice-ufrag:u${two.connection.port}`));
    [one, two].forEach((side) => {
      assert.deepEqual(side.connection.options, { negotiated: true, id: 0 });
      side.close();
    });
  });

  test('keeps trying until there is a connection, and again when it is lost', async (t) => {
    const [one, two] = [new WebRtcTransport(), new WebRtcTransport()];
    await two.join(decodePairing(await one.invite()));
    const { connection } = two;
    t.mock.timers.tick(20000);
    assert.equal(connection.tried.length, 10, 'both addresses, five times');
    // Browsers ignore what they already know. The part up to the first space has to be new each time.
    assert.equal(new Set(connection.tried.map((candidate) => candidate.split(' ')[0])).size, 10);
    assert.ok(connection.tried.every((candidate) => /^candidate:\w+ 1 udp \d+ \S+ \d+ typ (host|srflx)/.test(candidate)));

    connection.become('connected');
    t.mock.timers.tick(20000);
    assert.equal(connection.tried.length, 10);
    connection.become('disconnected');
    t.mock.timers.tick(4000);
    assert.equal(connection.tried.length, 12);
    two.close();
    t.mock.timers.tick(20000);
    assert.equal(connection.tried.length, 12);
  });

  test('does not wait forever for the addresses of the device', async (t) => {
    FakeConnection.slow = true;
    const transport = new WebRtcTransport();
    let code = null;
    transport.invite().then((result) => { code = result; });
    await settle();
    assert.equal(code, null);
    t.mock.timers.tick(3000);
    await settle();
    assert.equal(decodePairing(code).candidates.length, 2);
  });

  test('delivers messages and ignores nonsense', () => {
    const transport = new WebRtcTransport();
    const received = [];
    transport.onMessage = (message) => received.push(message);
    transport.send({ early: true });
    transport.channel.readyState = 'open';
    transport.send({ plan: ['attack'] });
    assert.deepEqual(transport.channel.sent, ['{"plan":["attack"]}']);
    ['{"a":1}', 'not JSON', '{"b":2}'].forEach((data) => transport.channel.onmessage({ data }));
    assert.deepEqual(received, [{ a: 1 }, { b: 2 }]);
  });

  test('tells when the friend comes, is interrupted and leaves', async () => {
    const transport = new WebRtcTransport();
    const log = [];
    transport.knocked.then(() => log.push('knocked'));
    transport.opened.then(() => log.push('opened'));
    transport.onConnection = (connected) => log.push(connected);
    transport.onClose = () => log.push('left');
    transport.connection.iceConnectionState = 'checking';
    transport.connection.oniceconnectionstatechange();
    await settle();
    transport.channel.onopen();
    await settle();
    transport.connection.become('disconnected');
    transport.connection.become('connected');
    transport.channel.onclose();
    assert.deepEqual(log, ['knocked', 'opened', false, true, 'left']);
  });

  test('says nothing when this player leaves', () => {
    const transport = new WebRtcTransport();
    transport.onClose = () => assert.fail('nobody else has left');
    transport.close();
    assert.ok(transport.connection.closed);
  });

  test('explains when the browser cannot do it', () => {
    delete globalThis.RTCPeerConnection;
    assert.throws(() => new WebRtcTransport(), { message: 'unsupported' });
  });
});
