'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { plan } = require('../core.js');

test('six people, six seats, no legal split', () => {
  const r = plan('3', '3', 'AM 2 -\nPM 2 -\nEV 2 -');
  assert.deepEqual(r.loads, [0, 2, 4, 6]);
  assert.equal(r.extra, 1);
  assert.equal(r.count, '6');
  assert.equal(r.path, 'AAB');
  assert.deepEqual(r.need, [1, 0]);
});

test('moving one pair costs less than moving a family of four', () => {
  const r = plan('4', '5', 'RED 4 A\nOAK 2 A\nBAY 3 B');
  assert.equal(r.path, 'ABB');
  assert.equal(r.moved, 2);
  assert.equal(r.count, '1');
  assert.equal(r.extra, 0);
});

test('a lock can rule out a split even with seats left elsewhere', () => {
  const r = plan('1', '8', 'PIN 3 A!\nFLEX 1 B');
  assert.deepEqual(r.loads, [3, 4]);
  assert.deepEqual(r.need, [2, 0]);
  assert.equal(r.path, 'AB');
});

test('a feasible move outranks an extra seat with zero moves', () => {
  assert.equal(plan('0', '1', 'Q 1 A').path, 'B');
});

test('reject ambiguous or invalid input before planning', () => {
  assert.throws(() => plan('3.0', '2', 'B 1 A'), /capacity A/);
  assert.throws(() => plan('2', '3', 'X 1 A\nx 1 B'), /Line 2.*duplicate/i);
  assert.throws(() => plan('5', '4', 'B 1 -!'), /Line 1/);
});
