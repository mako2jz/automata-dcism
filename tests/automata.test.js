// Run: node tests/automata.test.js
const assert = require('assert');
const F = require('../js/automata.js');
const { M } = F;
const eq = (a, b) => F.findDifference(a, b) === null;
const re = r => F.regexToNFA(r);

// LE1 example 1: accepts strings with at least two 0s
const ex1 = M({ start: 'A', accept: 'C', t: 'A 0 B; A 1 A; B 0 C; B 1 B; C 0,1 C' });
assert.strictEqual(F.classify(ex1).type, 'DFA');
assert(F.accepts(ex1, '1010') && !F.accepts(ex1, '0111'));
assert(eq(ex1, re('1*01*0(0+1)*')));

// LE3 example 2 subset construction
const nfa2 = M({ start: 'A', accept: 'C', t: 'A a A; A a B; A b C; B a A; B b B; C b A; C b B' });
const d2 = F.subset(nfa2).fa;
assert.strictEqual(F.classify(d2).type, 'DFA');
assert(eq(d2, nfa2));
assert.deepStrictEqual(d2.states.map(s => s.id), ['A', 'AB', 'C', 'BC', 'Φ']);

// LE4 slide: ε-NFA → NFA table (A: 0→ABC 1→BC, *A *B *C)
const en = M({ start: 'A', accept: 'C', t: 'A 0 A; A ε B; B 1 B; B ε C; C 0,1 C' });
const n = F.removeEpsilon(en).fa;
const targets = (q, a) => n.trans.filter(t => t.from === q && t.sym === a).map(t => t.to).sort().join('');
assert.strictEqual(targets('A', '0'), 'ABC');
assert.strictEqual(targets('A', '1'), 'BC');
assert.strictEqual(targets('B', '0'), 'C');
assert(n.states.every(s => s.accept));
assert(eq(n, en));

// LE4 example 2 = (a+b)*a
const en2 = M({ start: '1', accept: '9', t: '1 ε 2; 1 ε 8; 2 ε 3; 2 ε 5; 3 a 4; 4 ε 7; 5 b 6; 6 ε 7; 7 ε 2; 7 ε 8; 8 a 9' });
assert(eq(en2, re('(a+b)*a')));
assert.strictEqual(F.setName(en2, F.closure(en2, ['1'])), '{1,2,3,5,8}');

// LE5 example 1: min has 4 states {A,C} {B} {D} {E}
const m1 = M({ start: 'A', accept: 'E', t: 'A 0 B; A 1 C; B 0 B; B 1 D; C 0 B; C 1 C; D 0 B; D 1 E; E 0 B; E 1 C' });
const min1 = F.minimize(m1).fa;
assert.strictEqual(min1.states.length, 4);
assert(min1.states.some(s => s.id === 'AC'));
assert(eq(min1, m1));

// LE5 example 2: 8 states, 4 unreachable
const m2 = M({ start: '1', accept: '3', t: '1 a 2; 1 b 6; 2 a 7; 2 b 3; 3 a 1; 3 b 3; 4 a 3; 4 b 7; 5 a 8; 5 b 6; 6 a 3; 6 b 7; 7 a 7; 7 b 5; 8 a 7; 8 b 3' });
const min2 = F.minimize(m2);
assert(eq(min2.fa, m2));
assert(min2.steps.some(s => /unreachable/i.test(s.text)));

// Thompson + full pipeline round-trip
for (const r of ['(a+b)*abb', '01*0', 'x(yz)*', 'abc*+j+k', '10+(0+11)0*1', '(0+11)(1+00)*', 'ε+a', '(x+y)*']) {
  const t = F.thompson(F.parseRegex(r)).fa;
  const nf = F.removeEpsilon(t).fa;
  assert.strictEqual(F.hasEps(nf), false);
  const d = F.subset(nf).fa;
  const mn = F.minimize(d).fa;
  assert(eq(t, nf) && eq(nf, d) && eq(d, mn), r);
  // state elimination back to regex
  const back = F.stateElimination(mn).re;
  assert(eq(re(back), mn), `${r} -> ${back}`);
}
assert.strictEqual(F.reStr(F.parseRegex('(a+b)*abb')), '(a+b)*abb');
assert.throws(() => F.parseRegex('(ab'));
assert.throws(() => F.parseRegex('*a'));
assert(!eq(re('(a+b)*'), re('a*b*')));
assert.strictEqual(F.findDifference(re('a*'), re('a*b')).str, '');

// LE6 example 3 Moore run
const moore = M({ kind: 'moore', start: 'Q0', t: 'Q0 a Q1; Q0 b Q2; Q1 a Q2; Q1 b Q3; Q2 a Q3; Q2 b Q4; Q3 a Q4; Q3 b Q4; Q4 a Q0; Q4 b Q0', out: { Q0: 0, Q1: 0, Q2: 1, Q3: 0, Q4: 0 } });
assert.strictEqual(F.runTransducer(moore, [...'aabab']).outs.join(''), '001001');

// LE7 Mealy → Moore: table example gives 6 states, outputs preserved
const mealy = M({ kind: 'mealy', start: 'Q0', t: 'Q0 a/0 Q3; Q0 b/1 Q1; Q1 a/1 Q0; Q1 b/0 Q3; Q2 a/1 Q2; Q2 b/0 Q2; Q3 a/0 Q1; Q3 b/1 Q0' });
const mo = F.mealyToMoore(mealy).fa;
assert.strictEqual(mo.states.length, 6);
for (const w of ['abba', 'aab', 'bbbab']) assert.strictEqual(F.runTransducer(mo, [...w]).outs.slice(1).join(''), F.runTransducer(mealy, [...w]).outs.join(''));
const me = F.mooreToMealy(moore).fa;
assert.strictEqual(F.runTransducer(me, [...'abbb']).outs.join(''), F.runTransducer(moore, [...'abbb']).outs.slice(1).join(''));

// 5-tuple round trip
const tup = F.toTuple(nfa2);
assert(eq(F.fromTuple(JSON.parse(JSON.stringify(tup)), 'acceptor'), nfa2));
assert.throws(() => F.fromTuple({ Q: ['A'], Sigma: ['0'], delta: { A: { 0: 'Z' } }, q0: 'A', F: [] }, 'acceptor'), /not in Q/);


// minimal NFA from regex: same language, hand-drawn size
for (const [r, n] of [['(a+b)*abb', 4], ['01*0', 3], ['x(yz)*', 3], ['(0+11)(1+00)*', null], ['ab+ba', null], ['(a+b)*', 1], ['ε', 1]]) {
  const m = F.minimalNFA(r).fa;
  assert(eq(m, re(r)), r);
  if (n) assert.strictEqual(m.states.length, n, r + ' states');
  console.log(r, '→', m.states.length, 'states', m.trans.length, 'arrows');
}

// ⁺ = one or more
assert(eq(re('a⁺'), re('aa*')) && eq(re('(ab)⁺c'), re('ab(ab)*c')) && eq(re('a⁺⁺'), re('aa*')));
assert(!F.accepts(re('a⁺'), '') && F.accepts(re('(0+1)⁺'), '10'));
assert(eq(F.minimalNFA('(ab)⁺').fa, re('ab(ab)*')));
assert.throws(() => F.parseRegex('⁺a'), /needs something before/);

// simplified ε-NFA follows the class slide: x+y → 2 states, xy → 3, x* → 4 states / 4 ε
const sz = r => { const f = F.simplifyENFA(r).fa; return [f.states.length, f.trans.filter(t => t.sym === F.EPS).length]; };
assert.deepStrictEqual(sz('x+y'), [2, 0]);
assert.deepStrictEqual(sz('xy'), [3, 0]);
assert.deepStrictEqual(sz('x*'), [4, 4]);
// same language as Thompson, incl. tricky ones (star inside union / concat)
for (const r of ['(a+b)*abb', '01*0', 'a*b*', '(ab)⁺c', 'ab+ba', '(0+11)(1+00)*', 'ε', '(a*b)*', 'a*+b', 'a*+b*', '(a+b*)c', 'x(yz)*', 'a**', '(a*)*b', 'ac+(a+b)*d+bcd*', '10+(0+11)0*1']) {
  assert(eq(F.simplifyENFA(r).fa, re(r)), r);
  console.log(r, '→', sz(r).join(' states, '), 'ε');
}

console.log('all automata tests passed');
