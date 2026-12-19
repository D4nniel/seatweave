'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {plan} = require('../core.js');

test('exactly 80 parties, huge tie count and stable choice', () => {
  const list = Array.from({length:80},(_,i)=>'X'+i+' 1 -').join('\n');
  const r = plan('40','40',list);
  assert.equal(r.count,'107507208733336176461620'); // 80 choose 40
  assert.equal(r.path,'A'.repeat(40)+'B'.repeat(40));
  assert.equal(plan('80','80',list).count, (2n**80n).toString());
  assert.throws(()=>plan('80','80',list+'\nLAST 1 B'),/Line 81/);
});

test('maximum loads are not silently clipped', () => {
  const list = Array.from({length:80},(_,i)=>'X'+i+' 80 -').join('\n');
  const r = plan('0','0',list);
  assert.equal(r.extra,6400);
  assert.equal(r.loads.length,81);
  assert.deepEqual(r.interval,[6400,0]);
  assert.deepEqual(r.need,[6400,0]);
});

test('dense reachable loads close to the upper bound', () => {
  const sizes = [1,2,4,8,16,32,64,...Array(73).fill(80)];
  const r = plan('80','80',sizes.map((n,i)=>'D'+i+' '+n+' -').join('\n'));
  assert.equal(r.extra,5807);
  assert.deepEqual(r.loads, Array.from({length:5968},(_,i)=>i));
});

test('CR, CRLF, LF, blanks, tabs, lowercase, 12-char ids and locked parties', () => {
  const r = plan('3','4','\r\n a-1234567890\t2  b!\rX 3 a!\n\n C 2 -  ');
  assert.deepEqual(r.rows[0],{id:'A-1234567890',size:2,origin:'B',locked:true});
  assert.deepEqual(r.loads,[3,5]);
  assert.equal(r.path,'BAB');
  assert.deepEqual(r.seats,[3,4]);
});

test('input bounds, physical line numbers and non-ASCII lookalikes', () => {
  const accept = text => plan('8','8',text);
  const valid = 'X 1 A'.padEnd(4096);
  assert.equal(accept(valid).total,1);
  assert.throws(()=>accept(valid+' '),/4,096/);
  for (const text of ['', null, {}, 4, '\r\n\t ', undefined]) assert.throws(()=>accept(text),/text|booking/);
  for (const bad of ['A 0 A','2 1 A','A 1','A 1 - x','A 1 AA','A 1 !B','A 2 A!!',
    'A 81 A','A 01 B','A +2 -','A 2.0 B','A 1e2 -','A Infinity B','A 2 A\u0000',
    '<img> 2 A','foo_bar 1 B','ABCDEFGHIJKLM 1 A','Ａ 1 A','ß 1 A','K １ B','A\u00a01 A',
    '\uFEFFA 1 A','A 1 A\u2028','A 2 \u202eB','A 1 A\u007f','A 2 A\f','A 1 A\uD800']) {
    assert.throws(()=>accept('\nZ 1 B\r\n'+bad), /Line 3/, JSON.stringify(bad));
  }
});

test('reject implicit numeric coercion on both capacities', () => {
  for (const bad of [null,NaN,1,{},[],true,undefined,'',' 2','+1','-0','02','81','100','1e1','2.0','1\n','０']) {
    assert.throws(()=>plan(bad,'1','Q 1 A'),/capacity A/);
    assert.throws(()=>plan('1',bad,'Q 1 A'),/capacity B/);
  }
});
