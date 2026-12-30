import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { BroadcastTransport } from '../js/net/broadcast-transport.js';
import { linkTransports } from '../js/net/linked-transport.js';
import { PROTOCOL_VERSION, Session } from '../js/net/session.js';

const tick = (ms = 30) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Two connected sessions, with a log of everything they send. */
function pair() {
  const log = [];
  const sessions = linkTransports().map((end, seat) => {
    const { send } = end;
    end.send = (message) => {
      log.push({ seat, ...message });
      send(message);
    };
    return new Session(end, seat);
  });
  return { log, sessions };
}

describe('session', () => {
  test('both sides get both values in seat order and the same seed', async () => {
    const { sessions: [one, two] } = pair();
    const [a, b] = await Promise.all([one.exchange('pick', 'knight'), two.exchange('pick', 'zombie')]);
    assert.deepEqual(a, b);
    assert.deepEqual(a.values, ['knight', 'zombie']);
    assert.ok(Number.isInteger(a.seed));
  });

  test('a choice is not revealed before the opponent has committed', async () => {
    const { log, sessions: [one, two] } = pair();
    const waiting = one.exchange('round', ['attack']);
    await tick();
    assert.deepEqual(log.map((m) => m.type), ['commit']);
    assert.ok(!JSON.stringify(log).includes('attack'));
    assert.equal(two.peerIsReady('round'), true);
    assert.equal(one.peerIsReady('round'), false, 'waiting for the other player does not make them ready');
    await Promise.all([waiting, two.exchange('round', ['block'])]);
  });

  test('a fast player can be one decision ahead', async () => {
    const { sessions: [one, two] } = pair();
    const first = one.exchange('r1', 1);
    const other = two.exchange('r1', 2);
    await first;
    const second = one.exchange('r2', 3);
    await tick();
    await other;
    assert.deepEqual((await two.exchange('r2', 4)).values, [3, 4]);
    assert.deepEqual((await second).values, [3, 4]);
  });

  test('changing the choice after the commit is detected', async () => {
    const { sessions: [one] } = pair();
    const result = one.exchange('pick', 'knight');
    one.receive({ version: PROTOCOL_VERSION, type: 'commit', key: 'pick', hash: 'made up' });
    one.receive({ version: PROTOCOL_VERSION, type: 'reveal', key: 'pick', value: 'orc', nonce: '00' });
    await assert.rejects(result, { message: 'changed' });
  });

  test('a different protocol version ends the session', async () => {
    const { sessions: [one] } = pair();
    const result = one.exchange('pick', 'knight');
    one.receive({ version: 999, type: 'commit', key: 'pick', hash: '' });
    await assert.rejects(result, { message: 'version' });
  });
});

describe('broadcast transport', () => {
  function open(room, seat) {
    const transport = new BroadcastTransport(room, seat);
    transport.log = [];
    transport.onOpen = () => transport.log.push('open');
    transport.onMessage = (message) => transport.log.push(message);
    transport.onClose = (reason) => transport.log.push(reason);
    transport.start();
    return transport;
  }

  test('connects two seats, delivers in order and survives a reload', async () => {
    const one = open('a', 0);
    await tick();
    let two = open('a', 1);
    await tick();
    one.send('x');
    one.send('y');
    await tick();
    assert.deepEqual(one.log, ['open']);
    assert.deepEqual(two.log, ['open', 'x', 'y']);
    two.close();
    await tick();
    two = open('a', 1);
    await tick();
    assert.deepEqual(one.log, ['open', 'left', 'open']);
    one.close();
    two.close();
  });

  test('rooms are separate and a seat can be used only once', async () => {
    const one = open('b', 0);
    const two = open('b', 1);
    const stranger = open('c', 1);
    await tick();
    const copy = open('b', 1);
    await tick();
    assert.deepEqual(stranger.log, []);
    assert.deepEqual(copy.log, ['taken']);
    assert.deepEqual([one.log, two.log], [['open'], ['open']]);
    [one, two, stranger, copy].forEach((transport) => transport.close());
  });
});
