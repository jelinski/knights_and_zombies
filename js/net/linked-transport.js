/**
 * Two transports that are connected to each other inside the same page. Used to
 * play against the computer. See broadcast-transport.js for what a transport is.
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
