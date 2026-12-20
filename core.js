'use strict';

const SeatWeave = (() => {
  function capacity(text, side) {
    if (typeof text !== 'string' || !/^(0|[1-9][0-9]?)$/.test(text) || Number(text) > 80) {
      throw new Error('Check capacity ' + side + '. Enter 0 to 80 without leading zeros.');
    }
    return Number(text);
  }

  function readBookings(text) {
    if (typeof text !== 'string' || text.length > 4096) {
      throw new Error('Use plain text up to 4,096 characters.');
    }
    const rows = [];
    const ids = new Set();
    for (const [i, line] of text.split(/\r\n?|\n/).entries()) {
      const at = 'Line ' + (i + 1) + ' — ';
      if (!/^[\t -~]*$/.test(line)) throw new Error(at + 'use printable ASCII or tabs.');
      if (!line.trim()) continue;
      if (rows.length >= 80) throw new Error(at + 'maximum 80 bookings.');
      const parts = line.trim().toUpperCase().split(/[ \t]+/);
      const [id, size, origin] = parts;
      if (parts.length !== 3) throw new Error(at + 'expected ID, size and vehicle, e.g. P1 2 A.');
      if (!/^[A-Z][A-Z0-9-]{0,11}$/.test(id)) {
        throw new Error(at + 'start the ID with a letter. Use 1–12 letters, digits or hyphens.');
      }
      if (ids.has(id)) throw new Error(at + 'duplicate booking ID.');
      if (!/^[1-9][0-9]?$/.test(size) || Number(size) > 80) {
        throw new Error(at + 'size must be 1–80 without leading zeros.');
      }
      if (!/^([AB]!?|-)$/.test(origin)) throw new Error(at + 'use A, B, A!, B! or -.');
      ids.add(id);
      rows.push({id, size: Number(size), origin: origin[0], locked: origin.endsWith('!')});
    }
    if (!rows.length) throw new Error('Add at least one booking.');
    return rows;
  }

  // Equal scores represent disjoint sets of assignments. Keep their exact
  // combined count, but display only the first path in A-before-B order.
  function best(old, candidate) {
    if (!old || candidate.extra < old.extra) return candidate;
    if (candidate.extra > old.extra) return old;
    if (candidate.moved < old.moved) return candidate;
    if (candidate.moved > old.moved) return old;
    const first = old.path < candidate.path ? old : candidate;
    return {...first, count: old.count + candidate.count};
  }

  // Once A's load and the processed prefix are fixed, B's load is fixed too.
  // A costlier prefix cannot win with any continuation of the same load.
  function extend(states, booking) {
    const next = new Map();
    const sides = booking.locked ? booking.origin : 'AB';
    for (const [load, state] of states) {
      for (const side of sides) {
        const a = load + (side === 'A' ? booking.size : 0);
        const moved = booking.origin !== '-' && booking.origin !== side;
        next.set(a, best(next.get(a), {
          path: state.path + side,
          moved: state.moved + (moved ? booking.size : 0),
          extra: 0, count: state.count
        }));
      }
    }
    return next;
  }

  // Keep the mathematical lower bound separate from what a dispatcher can
  // actually enter. For a positive minimum at least one vehicle is full
  // after expansion. Its load fixes the other load, so no option is repeated.
  function boundedRepairs(states, total, caps) {
    const options = [];
    let least = Infinity;
    for (const [a, {moved, path, count}] of states) {
      const b = total - a;
      if (a > 80 || b > 80) continue;
      const revised = [Math.max(a, caps[0]), Math.max(b, caps[1])];
      const extra = revised[0] + revised[1] - caps[0] - caps[1];
      if (extra > least) continue;
      if (extra < least) options.length = 0;
      least = extra;
      options.push({caps: revised, moved, path, count: count.toString()});
    }
    return options.sort((x,y) => x.moved - y.moved || x.path.localeCompare(y.path));
  }

  function plan(left, right, text) {
    const caps = [capacity(left, 'A'), capacity(right, 'B')];
    const rows = readBookings(text);
    const total = rows.reduce((n, r) => n + r.size, 0);
    let states = new Map([[0, {moved: 0, path: '', count: 1n, extra: 0}]]);
    for (const row of rows) states = extend(states, row);

    // Retain over-capacity states to explain infeasibility and find the
    // smallest hypothetical repair, even when the whole fleet is too small.
    let winner;
    for (const [a, state] of states) {
      const seats = [a, total - a];
      const need = seats.map((load, i) => Math.max(0, load - caps[i]));
      winner = best(winner, {...state, seats, need, extra: need[0] + need[1]});
    }
    const loads = [...states.keys()].sort((a, b) => a - b);
    return {
      ...winner, count: winner.count.toString(), rows, total, caps, loads,
      repairs: winner.extra ? boundedRepairs(states, total, caps) : [],
      interval: [Math.max(0, total - caps[1]), Math.min(total, caps[0])]
    };
  }

  return {plan};
})();

if (typeof module !== 'undefined') module.exports = SeatWeave;
