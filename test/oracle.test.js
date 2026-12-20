'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {plan} = require('../core.js');

// A deliberately slow reference. Enumerate whole manifests, discard locked
// violations, sort by total overflow, changed passengers, then A before B.
// No production parser, scoring function or prefix pruning is used here.
function reference(rows, a, b) {
  const choices = [];
  for (let mask = 0; mask < 2 ** rows.length; mask++) {
    const path = mask.toString(2).padStart(rows.length, '0').replaceAll('0', 'A').replaceAll('1', 'B');
    if (rows.some(([, s], i) => s.length === 2 && !s.startsWith(path[i]))) continue;
    let x = 0, y = 0, moved = 0;
    rows.forEach(([n,s], i) => {
      if (path[i] === 'A') x += n;
      else y += n;
      if (s === 'A' && path[i] === 'B') moved += n;
      if (s === 'B' && path[i] === 'A') moved += n;
    });
    const need = [x > a ? x - a : 0, y > b ? y - b : 0];
    choices.push({path, moved, seats:[x,y], need, extra:need[0]+need[1]});
  }
  // In increasing mask order paths are already alphabetical. Sort is stable.
  choices.sort((p,q) => p.extra-q.extra || p.moved-q.moved);
  const first = choices[0];
  const count = choices.filter(p => p.extra === first.extra && p.moved === first.moved).length;
  const loads = [...new Set(choices.map(p => p.seats[0]))].sort((x,y)=>x-y);
  // Try actual pairs of revised capacities, then board every legal manifest.
  // The first expansion cost with a fit may exceed the unconstrained optimum.
  const repairs = [];
  const bounded = choices.find(p => p.seats.every(n => n <= 80));
  if (first.extra && bounded) {
    for (let plusA = 0; plusA <= bounded.extra; plusA++) {
      const caps = [a + plusA, b + bounded.extra - plusA];
      if (Math.max(...caps) > 80) continue;
      const fits = choices.filter(p => p.seats[0] <= caps[0] && p.seats[1] <= caps[1]);
      if (!fits.length) continue;
      const moved = Math.min(...fits.map(p => p.moved));
      const best = fits.filter(p => p.moved === moved).sort((u,v) => u.path.localeCompare(v.path));
      repairs.push({caps, moved, path:best[0].path, count:String(best.length)});
    }
    repairs.sort((u,v) => u.moved-v.moved || u.path.localeCompare(v.path));
  }
  return {...first, count:String(count), loads, repairs};
}

function check(rows, a, b) {
  const input = rows.map(([n,s], i)=> 'R'+i+' '+n+' '+s).join('\n');
  const {caps, rows: parsed, interval, total, ...solution} = plan(String(a), String(b), input);
  const context = [a,b,input].join(' / ');
  assert.deepEqual(solution, reference(rows,a,b), context);
  assert.equal(total, rows.reduce((acc,[n])=>acc+n,0));
  assert.deepEqual(caps, [a,b]);
  assert.equal(parsed.length, rows.length);
  for (const x of solution.loads) {
    assert.equal(interval[0]<=x && x<=interval[1], x<=a && total-x<=b, context);
  }
}

const marks = ['-', 'A', 'B', 'A!', 'B!'];
test('all lists of 1–3 parties with sizes 1–2, all marks, both capacities 0–4', () => {
  let checked = 0;
  function visit(list) {
    if (list.length) {
      for (let a=0; a<=4; a++) for (let b=0; b<=4; b++) {
        check(list,a,b);
        checked++;
      }
    }
    if (list.length < 3) {
      for (const s of marks) for (const n of [1,2]) visit([...list,[n,s]]);
    }
  }
  visit([]);
  assert.equal(checked, 27750);
});

test('500 reproducible larger manifests vs exhaustive enumeration', () => {
  let seed = 1503;
  const pick = n => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return Math.floor(n*seed/4294967296);
  };
  for (let i=0; i<500; i++) {
    const rows = Array.from({length:4+pick(7)},()=>[1+pick(12),marks[pick(5)]]);
    check(rows,pick(45),pick(45));
  }
});
