/**
 * Turns the connection details of a browser into a short code for a QR code, and back.
 *
 * Browsers describe a connection with a text of about 1000 characters. Most of
 * it is always the same, so a code only contains the rest: the fingerprint of
 * the encryption key, a user name and a password made up for this connection,
 * and the addresses where the device can be reached.
 *
 * A code looks like KZ4I…: the game, the version of the rules, I for an
 * invitation or R for a reply, and then these bytes written as letters:
 *
 *    2  only in a reply: the start of the fingerprint it replies to
 *   32  fingerprint
 *    …  user name and password, each with its length in front
 *    …  addresses: what it is (1), port (2), the address itself (4 or 16)
 */
import { GameError } from '../game-error.js';
import { PROTOCOL_VERSION } from './session.js';

const CAPITALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LETTERS = `${CAPITALS}${CAPITALS.toLowerCase()}0123456789`;
/** The characters browsers use in user names and passwords. */
const CREDENTIALS = `${LETTERS}+/`;

/**
 * An invitation is part of a link, and QR codes need 8 bits for each character
 * of a link. A reply consists of characters that only need 5.5 bits.
 */
const INVITATION = { letter: 'I', alphabet: `${LETTERS}-_`, bits: 6 };
const REPLY = { letter: 'R', alphabet: `${CAPITALS}234567`, bits: 5 };

/** Regroups bits: numbers with `from` bits each become numbers with `to` bits each. */
function regroup(numbers, from, to, { keepRest = false } = {}) {
  const result = [];
  let bits = 0;
  let count = 0;
  numbers.forEach((number) => {
    bits = (bits << from) | number;
    count += from;
    while (count >= to) {
      count -= to;
      result.push(bits >> count);
      bits &= (1 << count) - 1;
    }
  });
  if (keepRest && count) result.push(bits << (to - count));
  return result;
}

const toHex = (byte) => byte.toString(16).padStart(2, '0');
const fromHex = (text) => text.match(/../g).map((pair) => parseInt(pair, 16));

/** Every kind of address: its size, and how to turn it into bytes and back. read() returns null for other kinds. */
const IPV4 = {
  size: 4,
  read: (text) => (/^\d+(\.\d+){3}$/.test(text) ? text.split('.').map(Number) : null),
  write: (bytes) => bytes.join('.'),
};
const IPV6 = {
  size: 16,
  read(text) {
    if (!/^[\da-f]*:[\da-f:]+$/i.test(text)) return null;
    // '::' stands for as many zeros as it takes to get eight groups.
    const [start, end] = text.split('::').map((part) => part.split(':').filter(Boolean));
    const zeros = Array(Math.max(0, 8 - start.length - (end?.length ?? 0))).fill('0');
    const groups = [...start, ...zeros, ...(end ?? [])];
    return groups.length === 8 ? groups.flatMap((group) => fromHex(group.padStart(4, '0'))) : null;
  },
  write: (bytes) => bytes.map(toHex).join('').match(/.{4}/g).join(':'),
};
/** Without permission for the camera, many browsers hide the address of the device behind a random name. */
const HIDDEN = {
  size: 16,
  read: (text) => (/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\.local$/i.test(text) ? fromHex(text.replace(/-|\.local$/gi, '')) : null),
  write: (bytes) => `${bytes.map(toHex).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')}.local`,
};

/**
 * What an address can be, and how many of each fit into a code. 'host' is an
 * address of the device itself, 'srflx' is where the internet sees it. The
 * position in this list is the number that a code uses.
 */
const ADDRESSES = [
  { type: 'host', format: IPV4, limit: 3 },
  { type: 'srflx', format: IPV4, limit: 2 },
  { type: 'host', format: IPV6, limit: 2 },
  { type: 'srflx', format: IPV6, limit: 1 },
  { type: 'host', format: HIDDEN, limit: 2 },
];

/** The addresses in a description as bytes. The browser knows best which ones to prefer. */
function packAddresses(sdp) {
  const found = [...sdp.matchAll(/^a=candidate:\S+ 1 udp (\d+) (\S+) (\d+) typ (\S+)/gim)]
    .map(([, priority, address, port, type]) => ({ priority: Number(priority), address, port: Number(port), type }))
    .sort((a, b) => b.priority - a.priority);
  return ADDRESSES.flatMap(({ type, format, limit }, kind) => found
    .filter((candidate) => candidate.type === type)
    .map(({ address, port }) => ({ port, bytes: format.read(address) }))
    .filter(({ bytes }) => bytes)
    .slice(0, limit)
    .flatMap(({ port, bytes }) => [kind, port >> 8, port & 255, ...bytes]));
}

function packText(text) {
  return [text.length, ...regroup([...text].map((letter) => CREDENTIALS.indexOf(letter)), 6, 8, { keepRest: true })];
}

/**
 * @param sdp      the description a browser gave of itself
 * @param replyTo  the id of an invitation, if this is a reply
 */
export function encodePairing(sdp, replyTo = null) {
  const field = (name) => sdp.match(new RegExp(`^a=${name}(.+)$`, 'm'))[1].trim();
  const bytes = [
    ...(replyTo ? fromHex(replyTo) : []),
    ...fromHex(field('fingerprint:sha-256 ').replaceAll(':', '')),
    ...packText(field('ice-ufrag:')),
    ...packText(field('ice-pwd:')),
    ...packAddresses(sdp),
  ];
  const { letter, alphabet, bits } = replyTo ? REPLY : INVITATION;
  return `KZ${PROTOCOL_VERSION}${letter}${regroup(bytes, 8, bits, { keepRest: true }).map((number) => alphabet[number]).join('')}`;
}

/** Does this look like a code of the game? It can also be the part of a link that starts with '#'. */
export const isPairingCode = (text) => /^#?KZ\d/.test(text);

/**
 * Reads a code, or a link with a code at the end.
 * @returns {{ id, replyTo, sdp, candidates }} `sdp` and `candidates` are for the browser. `replyTo`
 *   is the id of the invitation that a reply belongs to, and null for an invitation.
 * @throws {GameError}  if it is something else, incomplete, or from another version of the game
 */
export function decodePairing(text) {
  const code = text.slice(text.indexOf('#') + 1);
  if (!isPairingCode(code)) throw new GameError('otherCode');
  const [, version, letter, content] = code.match(/^KZ(\d+)(.?)(.*)$/s);
  if (Number(version) !== PROTOCOL_VERSION) throw new GameError('version');

  const kind = [INVITATION, REPLY].find((candidate) => candidate.letter === letter);
  const numbers = [...content].map((character) => kind?.alphabet.indexOf(character));
  if (!kind || numbers.includes(-1)) throw new GameError('damaged');
  const bytes = regroup(numbers, kind.bits, 8);
  const take = (count) => {
    if (bytes.length < count) throw new GameError('damaged');
    return bytes.splice(0, count);
  };
  const takeText = (minimum) => {
    const [length] = take(1);
    if (length < minimum) throw new GameError('damaged');
    return regroup(take(Math.ceil(length * 6 / 8)), 8, 6).slice(0, length).map((number) => CREDENTIALS[number]).join('');
  };

  const replyTo = kind === REPLY ? take(2).map(toHex).join('') : null;
  const fingerprint = take(32).map(toHex);
  // Browsers insist on these lengths.
  const [user, password] = [takeText(4), takeText(22)];
  const candidates = [];
  while (bytes.length) {
    const [number, high, low] = take(3);
    const address = ADDRESSES[number];
    if (!address) throw new GameError('damaged');
    const { type, format } = address;
    const index = candidates.length;
    const priority = (type === 'host' ? 126 : 100) * 2 ** 24 + (65535 - index) * 256 + 255;
    candidates.push(`candidate:${index + 1} 1 udp ${priority} ${format.write(take(format.size))} ${high * 256 + low} typ ${type}${type === 'srflx' ? ' raddr 0.0.0.0 rport 0' : ''}`);
  }

  return {
    id: fingerprint.slice(0, 2).join(''),
    replyTo,
    candidates,
    sdp: [
      'v=0',
      'o=- 1 1 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      `a=ice-ufrag:${user}`,
      `a=ice-pwd:${password}`,
      `a=fingerprint:sha-256 ${fingerprint.join(':').toUpperCase()}`,
      `a=setup:${replyTo ? 'active' : 'actpass'}`,
      'a=mid:0',
      'a=sctp-port:5000',
      'a=max-message-size:262144',
      ...candidates.map((candidate) => `a=${candidate}`),
      '',
    ].join('\r\n'),
  };
}
