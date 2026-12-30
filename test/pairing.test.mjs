import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePairing, encodePairing, isPairingCode } from '../js/net/pairing-code.js';
import { PROTOCOL_VERSION } from '../js/net/session.js';
import { qrSquares, readQr } from '../js/ui/qr.js';

const PRINT = Array.from({ length: 32 }, (_, i) => (i * 37 + 161) % 256).map((n) => n.toString(16).padStart(2, '0').toUpperCase());
const HIDDEN = '59ea77af-2ebd-422b-88a5-8cff1738a411.local';
const LINK = 'https://jelinski.github.io/knights_and_zombies/#';

/** Descriptions in the style of real browsers, with addresses that are reserved for examples. */
function describeAs(browser, addresses, setup = 'actpass') {
  const lines = {
    chrome: [
      'v=0', 'o=- 8710596031645794133 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
      'm=application 5634 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 203.0.113.7',
      ...addresses, 'a=ice-ufrag:+YeI', 'a=ice-pwd:PgFqbDCrpOq2gFYnuTcejeC/', 'a=ice-options:trickle',
      `a=fingerprint:sha-256 ${PRINT.join(':')}`, `a=setup:${setup}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
    ],
    firefox: [
      'v=0', 'o=mozilla...THIS_IS_SDPARTA-99.0 1365608703851847155 0 IN IP4 0.0.0.0', 's=-', 't=0 0', 'a=sendrecv',
      `a=fingerprint:sha-256 ${PRINT.join(':')}`, 'a=group:BUNDLE 0', 'a=ice-options:trickle', 'a=msid-semantic:WMS *',
      'm=application 5650 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 203.0.113.7',
      ...addresses, 'a=sendrecv', 'a=end-of-candidates', 'a=ice-pwd:8fad3d79400732e657be616b69180b18', 'a=ice-ufrag:94ce39a4',
      'a=mid:0', `a=setup:${setup}`, 'a=sctp-port:5000', 'a=max-message-size:1073741823', '',
    ],
  };
  return lines[browser].join('\r\n');
}

const host = (address, port = 52234, priority = 2122260223) => `a=candidate:1438590866 1 udp ${priority} ${address} ${port} typ host generation 0 network-id 1`;
const outside = (address, port = 5634) => `a=candidate:2771034822 1 udp 1677729535 ${address} ${port} typ srflx raddr 0.0.0.0 rport 0 generation 0`;

/** The addresses the other browser gets to know. */
const reachable = (code) => decodePairing(code).candidates.map((line) => {
  const [, , , , , address, port, , type] = line.replace(':', ' ').split(' ');
  return `${type} ${address} ${port}`;
});
const field = (sdp, name) => sdp.match(new RegExp(`a=${name}(.*)`))[1];

describe('pairing codes', () => {
  test('keep everything that makes a connection unique', () => {
    const invitation = decodePairing(encodePairing(describeAs('chrome', [host('192.0.2.15'), outside('203.0.113.7')])));
    assert.equal(field(invitation.sdp, 'ice-ufrag:'), '+YeI');
    assert.equal(field(invitation.sdp, 'ice-pwd:'), 'PgFqbDCrpOq2gFYnuTcejeC/');
    assert.equal(field(invitation.sdp, 'fingerprint:'), `sha-256 ${PRINT.join(':')}`);
    assert.equal(field(invitation.sdp, 'setup:'), 'actpass');
    assert.equal(invitation.replyTo, null);
    assert.match(invitation.sdp, /a=candidate:1 1 udp \d+ 192\.0\.2\.15 52234 typ host\r\na=candidate:2 1 udp \d+ 203\.0\.113\.7 5634 typ srflx raddr 0\.0\.0\.0 rport 0\r\n$/);
  });

  test('a reply knows which invitation it belongs to', () => {
    const invitation = decodePairing(encodePairing(describeAs('chrome', [])));
    const reply = decodePairing(encodePairing(describeAs('chrome', [host('192.0.2.20')], 'active'), invitation.id));
    assert.equal(reply.replyTo, invitation.id);
    assert.equal(field(reply.sdp, 'setup:'), 'active');
  });

  test('work with the longer passwords and other spelling of Firefox', () => {
    const { sdp } = decodePairing(encodePairing(describeAs('firefox', [
      `a=candidate:0 1 UDP 2122252543 ${HIDDEN} 60684 typ host`,
      `a=candidate:2 1 TCP 2105524479 ${HIDDEN} 9 typ host tcptype active`,
      'a=candidate:1 1 UDP 1686052863 203.0.113.7 5650 typ srflx raddr 0.0.0.0 rport 0',
    ])));
    assert.equal(field(sdp, 'ice-ufrag:'), '94ce39a4');
    assert.equal(field(sdp, 'ice-pwd:'), '8fad3d79400732e657be616b69180b18');
    assert.deepEqual(sdp.match(/udp \d+ \S+ \d+/g).map((line) => line.split(' ').slice(2).join(' ')), ['203.0.113.7 5650', `${HIDDEN} 60684`]);
  });

  test('carry all kinds of addresses', () => {
    const code = encodePairing(describeAs('chrome', [
      host('2001:db8::8a2e:370:7334', 65535), host('192.0.2.255', 1), host(HIDDEN), outside('203.0.113.7'), outside('2001:db8:1:2:3:4:5:6', 443),
    ]));
    assert.deepEqual(reachable(code), [
      'host 192.0.2.255 1',
      'srflx 203.0.113.7 5634',
      'host 2001:0db8:0000:0000:0000:8a2e:0370:7334 65535',
      'srflx 2001:0db8:0001:0002:0003:0004:0005:0006 443',
      `host ${HIDDEN} 52234`,
    ]);
  });

  test('leave out what is of no use, and keep the best addresses when there are many', () => {
    const many = Array.from({ length: 9 }, (_, i) => host(`192.0.2.${i}`, 5000 + i, 100 + i));
    const code = encodePairing(describeAs('chrome', [
      ...many, 'a=candidate:1 1 tcp 1518280447 192.0.2.99 9 typ host tcptype active', 'a=candidate:1 1 udp 5 198.51.100.1 9 typ relay raddr 0.0.0.0 rport 0',
    ]));
    assert.deepEqual(reachable(code), ['host 192.0.2.8 5008', 'host 192.0.2.7 5007', 'host 192.0.2.6 5006']);
  });

  test('also exist without any address', () => {
    assert.deepEqual(reachable(encodePairing(describeAs('chrome', []))), []);
  });

  test('are found at the end of a link', () => {
    const code = encodePairing(describeAs('chrome', [host('192.0.2.15')]));
    assert.equal(decodePairing(LINK + code).id, decodePairing(code).id);
    assert.ok(isPairingCode(code));
    assert.ok(isPairingCode(`#${code}`));
    ['', '#', '#about', 'KZ', 'https://example.com/'].forEach((text) => assert.ok(!isPairingCode(text)));
  });

  test('of anything else are refused', () => {
    ['', 'HELLO', 'WIFI:S:home;T:WPA;P:secret;;', 'https://example.com/#top', '5901234123457'].forEach((text) => {
      assert.throws(() => decodePairing(text), { message: 'otherCode' }, text);
    });
  });

  test('from another version of the game are refused', () => {
    const code = encodePairing(describeAs('chrome', []));
    const newer = code.replace(`KZ${PROTOCOL_VERSION}`, `KZ${PROTOCOL_VERSION + 1}`);
    assert.throws(() => decodePairing(newer), { message: 'version' });
    assert.throws(() => decodePairing(`KZ${PROTOCOL_VERSION + 10}?!`), { message: 'version' });
  });

  test('that are damaged are refused', () => {
    const code = encodePairing(describeAs('chrome', [host('192.0.2.15')]));
    // Without its end, an address is missing at least one byte.
    [code.slice(0, -2), code.slice(0, 40), code.slice(0, 5), code.slice(0, 4), code.slice(0, 3)].forEach((part) => {
      assert.throws(() => decodePairing(part), { message: 'damaged' }, part);
    });
    [code.replace('I', 'X'), `${code}%20`, `${code} `, `${code}____`].forEach((text) => {
      assert.throws(() => decodePairing(text), { message: 'damaged' }, text);
    });
  });
});

describe('QR codes', () => {
  /** What a perfect camera would see. */
  function photograph(text, scale = 4) {
    const rows = qrSquares(text);
    const size = rows.length * scale;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let i = 0; i < size * size; i += 1) {
      const dark = rows[Math.floor(i / size / scale)][Math.floor((i % size) / scale)];
      if (dark) data.fill(0, i * 4, i * 4 + 3);
    }
    return { width: size, height: size, data };
  }
  const addresses = [host('192.0.2.15'), outside('203.0.113.7'), host('2001:db8::1'), host('2001:db8::2'), outside('2001:db8::3'), host('192.0.2.16'), host('192.0.2.17')];

  test('the scanner can read what the game draws', () => {
    const invitation = LINK + encodePairing(describeAs('chrome', addresses));
    const reply = encodePairing(describeAs('firefox', addresses, 'active'), 'a1b2');
    [invitation, reply].forEach((text) => assert.equal(readQr(photograph(text)), text));
  });

  test('have a size that scanners like, also with many addresses', () => {
    const typical = [host('192.0.2.15'), outside('203.0.113.7')];
    const squares = (text) => qrSquares(text).length - 8;
    assert.equal(squares(LINK + encodePairing(describeAs('chrome', typical))), 49);
    assert.equal(squares(encodePairing(describeAs('chrome', typical, 'active'), 'a1b2')), 49);
    assert.equal(squares('short'), 49, 'smaller codes do not say how large they are');
    assert.ok(squares(LINK + encodePairing(describeAs('firefox', [...addresses, host(HIDDEN), host(HIDDEN)]))) <= 73);
  });

  test('use free room to survive reflections and dirt', () => {
    const text = encodePairing(describeAs('chrome', [host('192.0.2.15'), outside('203.0.113.7')], 'active'), 'a1b2');
    const picture = photograph(text);
    // A white spot in the middle hides about an eighth of the code.
    const [from, to] = [0.34, 0.66].map((part) => Math.round(picture.width * part));
    for (let y = from; y < to; y += 1) picture.data.fill(255, (y * picture.width + from) * 4, (y * picture.width + to) * 4);
    assert.equal(readQr(picture), text);
  });

  test('a picture without a code is no problem', () => {
    assert.equal(readQr({ width: 40, height: 40, data: new Uint8ClampedArray(6400).fill(255) }), null);
  });
});
