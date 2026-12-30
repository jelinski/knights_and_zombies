/**
 * Two transports that are connected to each other inside the same page. Used to
 * play against the computer.
 *
 * A transport is anything that has:
 *   send(message)        delivers a JSON-friendly object to the other player
 *   onMessage(message)   is called for every message, in order
 *
 * Nothing else in a match knows how messages travel. With a friend, they go
 * through webrtc-transport.js.
 */
export function linkTransports() {
  const ends = [{}, {}];
  ends.forEach((end, seat) => {
    end.onMessage = () => {};
    // A copy, and not right away: the same conditions as on a real network.
    end.send = (message) => {
      const copy = structuredClone(message);
      queueMicrotask(() => ends[1 - seat].onMessage(copy));
    };
  });
  return ends;
}
