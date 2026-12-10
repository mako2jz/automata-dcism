// Core automata algorithms. Pure functions over a plain FA object:
// { kind: 'acceptor'|'moore'|'mealy', states:[{id,x,y,accept,out}], start, trans:[{from,to,sym,out}], alphabet? }
(function (root) {
  const EPS = 'ε';
  const normSym = s => (['ε', 'eps', 'λ', 'e̲', '#'].includes(s) ? EPS : s);
  const clone = o => JSON.parse(JSON.stringify(o));

  function alpha(fa) {
    const s = new Set(fa.alphabet || []);
    fa.trans.forEach(t => { if (t.sym !== EPS) s.add(t.sym); });
    s.delete(EPS);
    return [...s].sort();
  }
  const hasEps = fa => fa.trans.some(t => t.sym === EPS);
  const idx = fa => Object.fromEntries(fa.states.map((s, i) => [s.id, i]));
  const sortIds = (fa, set) => [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const accSet = fa => new Set(fa.states.filter(s => s.accept).map(s => s.id));
  const getState = (fa, id) => fa.states.find(s => s.id === id);

  function setName(fa, set) {
    const arr = sortIds(fa, set);
    if (!arr.length) return 'Φ';
    return arr.every(id => /^[A-Za-z]$/.test(id)) ? arr.join('') : '{' + arr.join(',') + '}';
  }
  const fmtSet = (fa, set) => { const a = sortIds(fa, set); return a.length ? '{' + a.join(',') + '}' : 'Φ'; };

  function closure(fa, ids) {
    const seen = new Set(ids), st = [...ids];
    while (st.length) {
      const q = st.pop();
      for (const t of fa.trans) if (t.from === q && t.sym === EPS && !seen.has(t.to)) { seen.add(t.to); st.push(t.to); }
    }
    return seen;
  }
  function move(fa, ids, a) {
    const r = new Set();
    for (const t of fa.trans) if (ids.has(t.from) && t.sym === a) r.add(t.to);
    return r;
  }

  function classify(fa) {
    const sig = alpha(fa), issues = [];
    if (!fa.states.length) return { type: 'Empty', issues: ['No states yet.'] };
    if (!fa.start || !getState(fa, fa.start)) issues.push('No start state set.');
    if (hasEps(fa)) return { type: 'ε-NFA', issues: issues.concat('Has ε-transitions.') };
    let nondet = false, missing = 0;
    for (const s of fa.states) for (const a of sig) {
      const n = new Set(fa.trans.filter(t => t.from === s.id && t.sym === a).map(t => t.to)).size;
      if (n > 1) { nondet = true; issues.push(`δ(${s.id}, ${a}) has ${n} targets.`); }
      if (n === 0) missing++;
    }
    if (nondet) return { type: 'NFA', issues };
    if (missing) return { type: 'DFA (partial)', issues: issues.concat(`${missing} missing transition(s); they go to an implicit dead state Φ.`) };
    return { type: 'DFA', issues };
  }

  // Input tokenizer: "0 1 1" / "0,1,1" split on separators; otherwise one char per symbol.
  const tokenize = str => (/[\s,]/.test(str.trim()) ? str.split(/[\s,]+/).filter(Boolean) : [...str]);

  function simulate(fa, syms) {
    const F = accSet(fa);
    let cur = closure(fa, fa.start ? [fa.start] : []);
    const steps = [{ i: 0, set: cur }];
    syms.forEach((a, i) => {
      const mv = move(fa, cur, a);
      const prev = cur;
      cur = closure(fa, mv);
      steps.push({ i: i + 1, sym: a, prev, moved: mv, set: cur });
    });
    return { steps, accepted: [...cur].some(q => F.has(q)) };
  }
  const accepts = (fa, str) => simulate(fa, typeof str === 'string' ? [...str] : str).accepted;

  // BFS over pairs of subset-states; returns shortest string on which the two machines disagree, or null.
  function findDifference(f1, f2, extraSigma = []) {
    const sigma = [...new Set([...alpha(f1), ...alpha(f2), ...extraSigma])];
    const F1 = accSet(f1), F2 = accSet(f2);
    const key = (a, b) => sortIds(f1, a).join('\u0001') + '|' + sortIds(f2, b).join('\u0001');
    const q = [[closure(f1, f1.start ? [f1.start] : []), closure(f2, f2.start ? [f2.start] : []), []]];
    const seen = new Set([key(q[0][0], q[0][1])]);
    while (q.length) {
      const [a, b, w] = q.shift();
      const x = [...a].some(s => F1.has(s)), y = [...b].some(s => F2.has(s));
      if (x !== y) return { str: w.join(''), firstAccepts: x };
      for (const c of sigma) {
        const na = closure(f1, move(f1, a, c)), nb = closure(f2, move(f2, b, c));
        const k = key(na, nb);
        if (!seen.has(k)) { seen.add(k); q.push([na, nb, w.concat(c)]); }
      }
    }
    return null;
  }

  // ---------- layout ----------
  function layout(fa, { W = 150, H = 110, x0 = 80, y0 = 80 } = {}) {
    const depth = {}, order = [];
    if (fa.start && getState(fa, fa.start)) { depth[fa.start] = 0; order.push(fa.start); }
    for (let i = 0; i < order.length; i++) {
      const q = order[i];
      for (const t of fa.trans) if (t.from === q && !(t.to in depth)) { depth[t.to] = depth[q] + 1; order.push(t.to); }
    }
    let max = Math.max(-1, ...Object.values(depth));
    fa.states.forEach(s => { if (!(s.id in depth)) { depth[s.id] = max + 1; order.push(s.id); } });
    const cols = {};
    order.forEach(id => (cols[depth[id]] = cols[depth[id]] || []).push(id));
    const tallest = Math.max(...Object.values(cols).map(c => c.length));
    const cy = y0 + 40 + ((tallest - 1) * H) / 2;
    Object.entries(cols).forEach(([d, ids]) => ids.forEach((id, i) => {
      const s = getState(fa, id);
      s.x = x0 + d * W;
      s.y = cy + (i - (ids.length - 1) / 2) * H;
    }));
    return fa;
  }

  // ---------- build helper for lessons: M({start, accept, t:'A 0,1 B, A ε C', kind, out, pos}) ----------
  function M(spec) {
    const fa = { kind: spec.kind || 'acceptor', states: [], start: spec.start, trans: [] };
    const add = id => { if (!getState(fa, id)) fa.states.push({ id, x: 0, y: 0, accept: false, out: '' }); };
    (spec.states || '').split(/[\s,]+/).filter(Boolean).forEach(add);
    if (spec.start) add(spec.start);
    (spec.t || '').split(/[;\n]|,\s(?=\S+\s)/).map(s => s.trim()).filter(Boolean).forEach(tok => {
      const [from, syms, to] = tok.split(/\s+/);
      add(from); add(to);
      syms.split(',').forEach(sy => {
        const [sym, out] = sy.split('/');
        fa.trans.push(out !== undefined ? { from, to, sym: normSym(sym), out } : { from, to, sym: normSym(sym) });
      });
    });
    (spec.accept || '').split(/[\s,]+/).filter(Boolean).forEach(id => { add(id); getState(fa, id).accept = true; });
    Object.entries(spec.out || {}).forEach(([id, o]) => { add(id); getState(fa, id).out = String(o); });
    if (spec.alphabet) fa.alphabet = spec.alphabet.split(/[\s,]+/);
    layout(fa);
    Object.entries(spec.pos || {}).forEach(([id, [x, y]]) => Object.assign(getState(fa, id), { x, y }));
    return fa;
  }

  function partial(full, ids, transFilter = () => true) {
    const keep = new Set(ids);
    return { ...clone(full), states: clone(full.states.filter(s => keep.has(s.id))), trans: clone(full.trans.filter(t => keep.has(t.from) && keep.has(t.to) && transFilter(t))), start: keep.has(full.start) ? full.start : null };
  }

  // ---------- transition table HTML ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function tableHTML(fa, { eps = hasEps(fa), hlRows = [] } = {}) {
    const sig = alpha(fa).concat(eps ? [EPS] : []);
    const moore = fa.kind === 'moore', mealy = fa.kind === 'mealy';
    let h = `<table class="tt"><thead><tr><th>State</th>${sig.map(a => `<th>${esc(a)}</th>`).join('')}${moore ? '<th>Output</th>' : ''}</tr></thead><tbody>`;
    for (const s of fa.states) {
      const mark = (s.id === fa.start ? '→' : '') + (s.accept && fa.kind === 'acceptor' ? '*' : '');
      h += `<tr class="${hlRows.includes(s.id) ? 'hl' : ''}"><th>${mark}${esc(s.id)}</th>`;
      for (const a of sig) {
        const ts = fa.trans.filter(t => t.from === s.id && t.sym === a);
        const cell = ts.length ? ts.map(t => (mealy ? `${t.to},${t.out ?? ''}` : t.to)).join(mealy ? ' | ' : ',') : (fa.kind === 'acceptor' ? 'Φ' : '–');
        h += `<td>${esc(cell)}</td>`;
      }
      h += (moore ? `<td>${esc(s.out ?? '')}</td>` : '') + '</tr>';
    }
    return h + '</tbody></table>';
  }

  function tupleText(fa) {
    const Q = fa.states.map(s => s.id), sig = alpha(fa);
    const d = fa.trans.map(t => `δ(${t.from}, ${t.sym}) = ${t.to}` + (fa.kind === 'mealy' ? ` / ${t.out ?? ''}` : ''));
    const lines = [`Q  = {${Q.join(', ')}}`, `Σ  = {${sig.join(', ')}}`];
    if (fa.kind !== 'acceptor') {
      const outs = new Set(fa.kind === 'moore' ? fa.states.map(s => s.out) : fa.trans.map(t => t.out));
      lines.push(`Δ  = {${[...outs].filter(x => x !== '' && x != null).join(', ')}}`);
    }
    lines.push(`δ  : ${d.join('; ') || '(none)'}`);
    if (fa.kind === 'moore') lines.push(`λ  : ${fa.states.map(s => `λ(${s.id}) = ${s.out}`).join('; ')}`);
    lines.push(`q₀ = ${fa.start ?? '—'}`);
    if (fa.kind === 'acceptor') lines.push(`F  = {${fa.states.filter(s => s.accept).map(s => s.id).join(', ')}}`);
    return lines.join('\n');
  }

  // ---------- ε-NFA → NFA (course method: ε* · a · ε*) ----------
  function removeEpsilon(enfa) {
    const fa = clone(enfa), sig = alpha(fa), F = accSet(fa), steps = [];
    const out = { ...clone(fa), trans: [], states: clone(fa.states) };
    const cl = Object.fromEntries(fa.states.map(s => [s.id, closure(fa, [s.id])]));
    steps.push({
      src: fa, fa: partial(out, out.states.map(s => s.id), () => false),
      text: `<b>Step 1 — ε-closures.</b> ε*(q) is every state reachable from q using only ε-moves (always including q itself).`,
      table: `<table class="tt"><tr><th>q</th><th>ε*(q)</th></tr>${fa.states.map(s => `<tr><th>${esc(s.id)}</th><td>${fmtSet(fa, cl[s.id])}</td></tr>`).join('')}</table>`,
    });
    const rows = [];
    for (const s of fa.states) {
      const parts = [];
      for (const a of sig) {
        const e1 = cl[s.id], m = move(fa, e1, a), e2 = closure(fa, m);
        e2.forEach(to => out.trans.push({ from: s.id, to, sym: a }));
        parts.push(`<tr><th>${esc(s.id)}, ${esc(a)}</th><td>${fmtSet(fa, e1)}</td><td>${fmtSet(fa, m)}</td><td><b>${fmtSet(fa, e2)}</b></td></tr>`);
      }
      rows.push(...parts);
      steps.push({
        src: fa, srcHl: { states: [...cl[s.id]], states2: [s.id] },
        fa: partial(out, out.states.map(x => x.id)), hl: { states: [s.id], edges: out.trans.filter(t => t.from === s.id).map(t => [t.from, t.to]) },
        text: `<b>Row ${esc(s.id)}.</b> For each symbol: take ε*(${esc(s.id)}) = ${fmtSet(fa, cl[s.id])}, follow the symbol, then take the ε-closure of where you land. The result is δ'(${esc(s.id)}, a).`,
        table: `<table class="tt"><tr><th>q, a</th><th>ε*</th><th>a</th><th>ε*</th></tr>${rows.join('')}</table>`,
      });
    }
    const newF = [];
    out.states.forEach(s => { s.accept = [...cl[s.id]].some(q => F.has(q)); if (s.accept && !F.has(s.id)) newF.push(s.id); });
    steps.push({
      src: fa, fa: clone(out), hl: { states: out.states.filter(s => s.accept).map(s => s.id) },
      text: `<b>Final states.</b> A state is final in the NFA if its ε-closure contains an original final state. ${newF.length ? `New final state(s): <b>${newF.join(', ')}</b> (they can reach a final state for free via ε).` : 'No new final states were needed.'}`,
      table: tableHTML(out, { eps: false }),
    });
    const res = dropUnreachable(out);
    if (res.removed.length) steps.push({ src: fa, fa: res.fa, text: `<b>Clean-up.</b> State(s) <b>${res.removed.join(', ')}</b> can no longer be reached from the start state (they were only entered by ε-moves), so they are removed.`, table: tableHTML(res.fa) });
    return { fa: res.fa, steps };
  }

  function reachable(fa) {
    const seen = new Set(fa.start ? [fa.start] : []), st = [...seen];
    while (st.length) { const q = st.pop(); for (const t of fa.trans) if (t.from === q && !seen.has(t.to)) { seen.add(t.to); st.push(t.to); } }
    return seen;
  }
  function dropUnreachable(fa) {
    const r = reachable(fa);
    const removed = fa.states.filter(s => !r.has(s.id)).map(s => s.id);
    return { fa: partial(fa, [...r]), removed };
  }

  // ---------- subset construction ----------
  function subset(nfa) {
    const fa = clone(nfa), sig = alpha(fa), F = accSet(fa), eps = hasEps(fa), steps = [];
    const startSet = closure(fa, [fa.start]);
    const sets = [startSet], names = [setName(fa, startSet)], trans = [], rows = [];
    for (let i = 0; i < sets.length; i++) {
      const S = sets[i], cells = [], detail = [];
      for (const a of sig) {
        const T = closure(fa, move(fa, S, a)), n = setName(fa, T);
        if (!names.includes(n)) { sets.push(T); names.push(n); }
        trans.push({ from: names[i], to: n, sym: a });
        cells.push(n);
        const per = sortIds(fa, S).map(q => fmtSet(fa, move(fa, new Set([q]), a)));
        detail.push(`δ(${names[i]}, ${a}) = ${S.size ? per.join(' ∪ ') : 'Φ'}${eps ? ' then ε*' : ''} = <b>${fmtSet(fa, T)}</b>`);
      }
      rows.push({ name: names[i], cells, S });
      steps.push({ i, S, detail, names: names.slice(), trans: trans.slice(), rows: rows.slice() });
    }
    const dfa = { kind: 'acceptor', states: names.map((n, i) => ({ id: n, x: 0, y: 0, accept: [...sets[i]].some(q => F.has(q)), out: '' })), start: names[0], trans };
    layout(dfa);
    const rowsHTML = (rs, last) => `<table class="tt"><tr><th>DFA state</th>${sig.map(a => `<th>${esc(a)}</th>`).join('')}</tr>${rs.map(r => `<tr class="${r.name === last ? 'hl' : ''}"><th>${r.name === names[0] ? '→' : ''}${esc(r.name)}</th>${r.cells.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    const out = [{
      src: fa, srcHl: { states: [...startSet] }, fa: partial({ ...dfa, states: dfa.states.map(s => ({ ...s, accept: false })) }, [names[0]]), hl: { states: [names[0]] },
      text: `<b>Start.</b> The DFA start state is the set ${eps ? 'ε*(' + fa.start + ')' : '{' + fa.start + '}'} = <b>${fmtSet(fa, startSet)}</b>, named <b>${esc(names[0])}</b>. Each DFA state stands for "the set of NFA states we could be in".`,
    }];
    steps.forEach(st => {
      const vis = st.names;
      const shown = { ...dfa, states: dfa.states.map(s => ({ ...s, accept: false })), trans: st.trans };
      const newOnes = vis.filter(n => !(out.at(-1).fa.states.some(s => s.id === n)));
      out.push({
        src: fa, srcHl: { states: [...st.S] }, fa: partial(shown, vis), hl: { states: [names[st.i]], states2: newOnes, edges: st.trans.filter(t => t.from === names[st.i]).map(t => [t.from, t.to]) },
        text: `<b>Process ${esc(names[st.i])}.</b> For every symbol, union the NFA moves of each member state:<br>${st.detail.join('<br>')}${newOnes.length ? `<br>New DFA state(s) discovered: <b>${newOnes.map(esc).join(', ')}</b> — they get their own row.` : '<br>No new states — nothing new to process from here.'}${st.S.size === 0 ? '<br><i>Φ is the dead (trap) state: once there, every symbol keeps you there.</i>' : ''}`,
        table: rowsHTML(st.rows, names[st.i]),
      });
    });
    out.push({
      src: fa, fa: clone(dfa), hl: { states: dfa.states.filter(s => s.accept).map(s => s.id) },
      text: `<b>Final states.</b> Every DFA state whose set contains an NFA final state (${[...F].join(', ') || 'none'}) is final: <b>${dfa.states.filter(s => s.accept).map(s => s.id).join(', ') || 'none'}</b>. No more unprocessed states, so the DFA is complete.`,
      table: tableHTML(dfa),
    });
    return { fa: dfa, steps: out };
  }

  // ---------- complete a DFA with dead state ----------
  function complete(dfa) {
    const fa = clone(dfa), sig = alpha(fa);
    let added = false;
    const dead = fa.states.some(s => s.id === 'Φ') ? 'Φ′' : 'Φ';
    for (const s of fa.states.slice()) for (const a of sig) if (!fa.trans.some(t => t.from === s.id && t.sym === a)) { added = true; fa.trans.push({ from: s.id, to: dead, sym: a }); }
    if (added) {
      const mx = Math.max(...fa.states.map(s => s.x)), my = Math.max(...fa.states.map(s => s.y));
      fa.states.push({ id: dead, x: mx, y: my + 110, accept: false, out: '' });
      sig.forEach(a => fa.trans.push({ from: dead, to: dead, sym: a }));
    }
    return { fa, added };
  }

  // ---------- minimization by k-equivalence (Moore's algorithm, as in class) ----------
  function minimize(dfa0) {
    const c = classify(dfa0);
    if (c.type === 'NFA' || c.type === 'ε-NFA') throw new Error('Minimization needs a DFA. Convert the ' + c.type + ' to a DFA first.');
    const steps = [];
    let { fa, added } = complete(dfa0);
    if (added) steps.push({ fa: clone(fa), hl: { states: ['Φ'] }, text: '<b>Complete the DFA.</b> Some transitions were missing, so a dead state Φ is added to catch them. Minimization needs every δ(q,a) defined.', table: tableHTML(fa) });
    const r = dropUnreachable(fa);
    if (r.removed.length) steps.push({ fa: clone(fa), hl: { states2: r.removed }, text: `<b>Remove unreachable states.</b> No path from ${fa.start} reaches <b>${r.removed.join(', ')}</b>, so they can never affect the language. Delete them first.`, table: tableHTML(fa, { hlRows: r.removed }) });
    fa = r.fa;
    const sig = alpha(fa), F = accSet(fa);
    let P = [fa.states.filter(s => !F.has(s.id)).map(s => s.id), fa.states.filter(s => F.has(s.id)).map(s => s.id)].filter(g => g.length);
    const delta = (q, a) => fa.trans.find(t => t.from === q && t.sym === a)?.to;
    const gname = g => setName(fa, new Set(g));
    const pStr = P2 => P2.map(g => '{' + g.join(',') + '}').join(' ');
    const groupOf = (P2, q) => P2.findIndex(g => g.includes(q));
    const colors = P2 => Object.fromEntries(P2.flatMap((g, i) => g.map(q => [q, i])));
    steps.push({ fa: clone(fa), groups: colors(P), text: `<b>0-equivalence.</b> Split states into non-final and final: <b>${pStr(P)}</b>. Two states are 0-equivalent if both are final or both are non-final (the empty string can't tell them apart).` });
    for (let k = 1; ; k++) {
      const next = [];
      for (const g of P) {
        const buckets = new Map();
        for (const q of g) {
          const sigk = sig.map(a => groupOf(P, delta(q, a))).join(',');
          if (!buckets.has(sigk)) buckets.set(sigk, []);
          buckets.get(sigk).push(q);
        }
        next.push(...buckets.values());
      }
      const tbl = `<table class="tt"><tr><th>State</th>${sig.map(a => `<th>${esc(a)} → group</th>`).join('')}</tr>${fa.states.map(s => `<tr><th>${esc(s.id)}</th>${sig.map(a => { const d = delta(s.id, a); return `<td>${esc(d)} ∈ ${gname(P[groupOf(P, d)])}</td>`; }).join('')}</tr>`).join('')}</table>`;
      const changed = next.length !== P.length;
      steps.push({
        fa: clone(fa), groups: colors(next), table: tbl,
        text: changed
          ? `<b>${k}-equivalence.</b> Inside each group, states stay together only if every symbol sends them to the same (${k - 1})-group. Result: <b>${pStr(next)}</b>.`
          : `<b>${k}-equivalence.</b> No group splits: <b>${pStr(next)}</b> equals the ${k - 1}-equivalence, so we stop. States in the same group are indistinguishable and can be merged.`,
      });
      P = next;
      if (!changed) break;
    }
    const min = { kind: 'acceptor', states: P.map(g => ({ id: gname(g), x: 0, y: 0, accept: F.has(g[0]), out: '' })), start: gname(P[groupOf(P, fa.start)]), trans: [] };
    for (const g of P) for (const a of sig) min.trans.push({ from: gname(g), to: gname(P[groupOf(P, delta(g[0], a))]), sym: a });
    min.states.sort((x, y) => (x.id === min.start ? -1 : y.id === min.start ? 1 : 0));
    layout(min);
    steps.push({ fa: clone(min), text: `<b>Minimal DFA.</b> Each group becomes one state (${fa.states.length} → <b>${min.states.length}</b> states). A group is final if its members are final; its transitions come from any one member.`, table: tableHTML(min) });
    return { fa: min, steps };
  }

  // ---------- regular expressions ----------
  // Grammar (course notation): union '+' or '|', concatenation by juxtaposition or '.', '*' closure, ε via 'ε'/'λ', ∅ via '∅'.
  function parseRegex(src) {
    const s = src.replace(/\s+/g, '');
    let i = 0;
    const err = m => { throw new Error(`${m} at position ${i + 1} in "${s}"`); };
    const peek = () => s[i];
    function alt() { let n = cat(); while (peek() === '+' || peek() === '|') { i++; n = { t: 'alt', a: n, b: cat() }; } return n; }
    function cat() {
      let n = null;
      while (i < s.length && !['+', '|', ')'].includes(peek())) { if (peek() === '.') { i++; continue; } const r = star(); n = n ? { t: 'cat', a: n, b: r } : r; }
      if (!n) err('Expected a symbol');
      return n;
    }
    // x⁺ = xx* (one or more)
    function star() { let n = atom(); while (peek() === '*' || peek() === '⁺') { n = s[i++] === '*' ? { t: 'star', a: n } : { t: 'cat', a: n, b: { t: 'star', a: n } }; } return n; }
    function atom() {
      const c = peek();
      if (c === '(') { i++; const n = alt(); if (peek() !== ')') err('Missing ")"'); i++; return n; }
      if (c === undefined) err('Unexpected end');
      if (c === '*' || c === '⁺') err(`"${c}" needs something before it`);
      i++;
      if (c === 'ε' || c === 'λ') return { t: 'eps' };
      if (c === '∅' || c === 'Φ') return { t: 'empty' };
      return { t: 'sym', v: c };
    }
    if (!s) throw new Error('Regular expression is empty');
    const n = alt();
    if (i < s.length) err(`Unexpected "${s[i]}"`);
    return n;
  }
  const PREC = { alt: 1, cat: 2, star: 3, sym: 4, eps: 4, empty: 4 };
  function reStr(n, p = 0) {
    if (!n) return '∅';
    let r;
    switch (n.t) {
      case 'sym': return n.v;
      case 'eps': return 'ε';
      case 'empty': return '∅';
      case 'alt': r = reStr(n.a, 1) + '+' + reStr(n.b, 1); break;
      case 'cat': r = reStr(n.a, 2) + reStr(n.b, 2); break;
      case 'star': return reStr(n.a, 3) + '*';
    }
    return PREC[n.t] < p ? '(' + r + ')' : r;
  }
  // smart constructors used by state elimination (null = ∅)
  const rCat = (a, b) => (!a || !b ? null : a.t === 'eps' ? b : b.t === 'eps' ? a : { t: 'cat', a, b });
  const rAlt = (a, b) => (!a ? b : !b ? a : reStr(a) === reStr(b) ? a : { t: 'alt', a, b });
  const rStar = a => (!a || a.t === 'eps' ? { t: 'eps' } : a.t === 'star' ? a : { t: 'star', a });

  function thompson(ast) {
    let n = 0;
    const steps = [];
    const mk = () => String(++n);
    function frag(node) {
      let f;
      if (node.t === 'sym' || node.t === 'eps') {
        const s = mk(), e = mk();
        f = { s, e, st: [s, e], tr: [{ from: s, to: e, sym: node.t === 'eps' ? EPS : node.v }] };
        steps.push({ f, text: `<b>Symbol ${node.t === 'eps' ? 'ε' : esc(node.v)}.</b> A start state and an end state joined by one ${node.t === 'eps' ? 'ε-' : ''}transition.` });
      } else if (node.t === 'empty') {
        const s = mk(), e = mk();
        f = { s, e, st: [s, e], tr: [] };
        steps.push({ f, text: '<b>∅.</b> Start and end with no transition: accepts nothing.' });
      } else if (node.t === 'cat') {
        const a = frag(node.a), b = frag(node.b);
        f = { s: a.s, e: b.e, st: a.st.concat(b.st), tr: a.tr.concat(b.tr, [{ from: a.e, to: b.s, sym: EPS }]) };
        steps.push({ f, hlE: [[a.e, b.s]], text: `<b>Concatenation ${esc(reStr(node))}.</b> Link the end of <code>${esc(reStr(node.a))}</code> to the start of <code>${esc(reStr(node.b))}</code> with ε: first match the left part, then the right.` });
      } else if (node.t === 'alt') {
        const a = frag(node.a), b = frag(node.b), s = mk(), e = mk();
        f = { s, e, st: [s, ...a.st, ...b.st, e], tr: a.tr.concat(b.tr, [{ from: s, to: a.s, sym: EPS }, { from: s, to: b.s, sym: EPS }, { from: a.e, to: e, sym: EPS }, { from: b.e, to: e, sym: EPS }]) };
        steps.push({ f, hlS: [s, e], text: `<b>Union ${esc(reStr(node))}.</b> New start ${s} branches by ε into both sub-machines; both ends join by ε into new end ${e}. Either branch may be taken.` });
      } else if (node.t === 'star') {
        const a = frag(node.a), s = mk(), e = mk();
        f = { s, e, st: [s, ...a.st, e], tr: a.tr.concat([{ from: s, to: a.s, sym: EPS }, { from: a.e, to: e, sym: EPS }, { from: a.e, to: a.s, sym: EPS }, { from: s, to: e, sym: EPS }]) };
        steps.push({ f, hlS: [s, e], text: `<b>Kleene star ${esc(reStr(node))}.</b> New start ${s} and end ${e}. ε from ${s} to ${e} allows zero repetitions; the ε loop back from ${a.e} to ${a.s} allows repeating.` });
      }
      return f;
    }
    const top = frag(ast);
    const toFA = f => {
      const fa = { kind: 'acceptor', states: f.st.map(id => ({ id, x: 0, y: 0, accept: id === f.e, out: '' })), start: f.s, trans: f.tr.map(t => ({ ...t })) };
      return layout(fa);
    };
    const out = steps.map(st => ({ fa: toFA(st.f), hl: { states: st.hlS || [], edges: st.hlE || [] }, text: st.text }));
    const fa = toFA(top);
    out.push({ fa, text: `<b>Done.</b> The ε-NFA for <code>${esc(reStr(ast))}</code> has ${fa.states.length} states: start ${top.s}, single final state ${top.e}.` });
    return { fa, steps: out };
  }

  // ---------- FA → regular expression (state elimination) ----------
  function stateElimination(fa0, order) {
    const fa = clone(fa0), steps = [];
    const ids = fa.states.map(s => s.id);
    const R = {};
    const get = (p, q) => R[p]?.[q] ?? null;
    const set = (p, q, v) => { (R[p] = R[p] || {})[q] = v; };
    fa.trans.forEach(t => set(t.from, t.to, rAlt(get(t.from, t.to), t.sym === EPS ? { t: 'eps' } : parseRegex(t.sym))));
    const finals = fa.states.filter(s => s.accept).map(s => s.id);
    const pos = Object.fromEntries(fa.states.map(s => [s.id, [s.x, s.y]]));
    let live = ids.slice(), start = fa.start, final;
    const notes = [];
    const startHasIn = fa.trans.some(t => t.to === fa.start);
    if (startHasIn) { start = 'qi'; set('qi', fa.start, { t: 'eps' }); live.unshift('qi'); pos.qi = [pos[fa.start][0] - 110, pos[fa.start][1]]; notes.push('Rule 1: the start state has incoming edges, so add a new start <b>qi</b> with ε to ' + fa.start + '.'); }
    else notes.push('Rule 1: the start state has no incoming edges, so it can stay.');
    const finalHasOut = finals.length === 1 && fa.trans.some(t => t.from === finals[0]);
    if (finals.length !== 1 || finalHasOut || finals[0] === start) {
      final = 'qf'; finals.forEach(f => set(f, 'qf', rAlt(get(f, 'qf'), { t: 'eps' }))); live.push('qf');
      const mx = Math.max(...Object.values(pos).map(p => p[0])), avgY = finals.length ? finals.reduce((s, f) => s + pos[f][1], 0) / finals.length : 100;
      pos.qf = [mx + 120, avgY];
      notes.push(`Rules 2 & 3: need one final state with no outgoing edges, so add a new final <b>qf</b> with ε from ${finals.join(', ') || '(no final states)'}.`);
    } else { final = finals[0]; notes.push('Rules 2 & 3: there is exactly one final state and it has no outgoing edges, so it can stay.'); }
    const snap = (hl = {}) => {
      const g = { kind: 'acceptor', states: live.map(id => ({ id, x: pos[id][0], y: pos[id][1], accept: id === final, out: '' })), start, trans: [] };
      live.forEach(p => live.forEach(q => { const v = get(p, q); if (v) g.trans.push({ from: p, to: q, sym: reStr(v) }); }));
      return { fa: g, hl };
    };
    steps.push({ src: fa0, ...snap(), text: '<b>Prepare the graph.</b> The input machine is on the left.<br>' + notes.join('<br>') + '<br>Parallel edges are merged with +.' });
    const elim = (order && order.length ? order : live.filter(q => q !== start && q !== final)).filter(q => live.includes(q) && q !== start && q !== final);
    for (const q of elim) {
      const before = snap({ states2: [q] });
      const loop = get(q, q), lines = [];
      const ins = live.filter(p => p !== q && get(p, q)), outs = live.filter(r => r !== q && get(q, r));
      for (const p of ins) for (const r of outs) {
        const via = rCat(rCat(get(p, q), rStar(loop)), get(q, r));
        const old = get(p, r);
        set(p, r, rAlt(old, via));
        lines.push(`${p}→${r}: ${old ? `<code>${esc(reStr(old))}</code> + ` : ''}<code>${esc(reStr(get(p, q)))}</code>${loop ? `<code>(${esc(reStr(loop))})*</code>` : ''}<code>${esc(reStr(get(q, r)))}</code> = <b><code>${esc(reStr(get(p, r)))}</code></b>`);
      }
      live = live.filter(x => x !== q);
      steps.push({
        src: before.fa, srcHl: before.hl, ...snap({ edges: lines.length ? ins.flatMap(p => outs.map(r => [p, r])) : [] }),
        text: `<b>Eliminate ${esc(q)}.</b> For every path p → ${esc(q)} → r, add a direct edge labelled <code>R(p,${esc(q)}) R(${esc(q)},${esc(q)})* R(${esc(q)},r)</code>.<br>${lines.join('<br>') || 'No paths pass through this state, so it just disappears.'}`,
      });
    }
    const rest = live.filter(q => q !== start && q !== final);
    if (rest.length) throw new Error('Order must eliminate all intermediate states; missing: ' + rest.join(', '));
    const re = get(start, final);
    const str = re ? reStr(re) : '∅';
    steps.push({ src: fa0, ...snap({ edges: [[start, final]] }), text: `<b>Result.</b> Only the start and final state remain. The label on the edge is the regular expression: <b><code>${esc(str)}</code></b>` });
    return { re: str, steps };
  }

  // ---------- transducers ----------
  function runTransducer(fa, syms) {
    let q = fa.start;
    const path = [q], outs = [];
    if (fa.kind === 'moore') outs.push(getState(fa, q)?.out ?? '');
    for (const a of syms) {
      const t = fa.trans.find(t => t.from === q && t.sym === a);
      if (!t) return { path, outs, stuck: a };
      q = t.to; path.push(q);
      outs.push(fa.kind === 'moore' ? getState(fa, q)?.out ?? '' : t.out ?? '');
    }
    return { path, outs };
  }

  function mooreToMealy(moore) {
    const fa = clone(moore);
    const out = { kind: 'mealy', states: fa.states.map(s => ({ ...s, out: '' })), start: fa.start, trans: fa.trans.map(t => ({ ...t, out: getState(fa, t.to).out })) };
    const steps = [{ src: fa, fa: { ...clone(out), trans: [] }, text: '<b>Keep the same states.</b> A Mealy machine prints on transitions, a Moore machine prints in states. Rule: a transition <i>into</i> state p prints λ(p).' }];
    fa.states.forEach(s => {
      const ins = out.trans.filter(t => t.to === s.id);
      steps.push({
        src: fa, srcHl: { states: [s.id] }, fa: { ...clone(out), trans: out.trans.filter(t => fa.states.findIndex(x => x.id === t.to) <= fa.states.findIndex(x => x.id === s.id)) }, hl: { edges: ins.map(t => [t.from, t.to]) },
        text: `<b>State ${esc(s.id)} outputs ${esc(s.out)}.</b> Every transition entering ${esc(s.id)} becomes <code>symbol/${esc(s.out)}</code>: ${ins.map(t => `${t.from} -${t.sym}/${t.out}→ ${t.to}`).join(', ') || 'none'}.`,
      });
    });
    steps.push({ src: fa, fa: clone(out), text: '<b>Done.</b> For input of length n the Mealy machine prints n symbols; the Moore machine printed n+1 (the extra one is λ(q₀) before any input).', table: tableHTML(out) });
    return { fa: out, steps };
  }

  function mealyToMoore(mealy) {
    const fa = clone(mealy), steps = [], split = {};
    const ix = idx(fa);
    for (const s of fa.states) {
      const outs = [...new Set(fa.trans.filter(t => t.to === s.id).map(t => t.out ?? ''))];
      split[s.id] = outs.length ? outs : [null];
    }
    const name = (q, o) => (split[q].length > 1 ? q + o : q);
    const states = [];
    for (const s of fa.states) split[s.id].forEach((o, k) => states.push({ id: name(s.id, o), x: s.x + k * 55, y: s.y + k * 75, accept: false, out: o ?? '' }));
    const trans = [];
    for (const s of fa.states) for (const o of split[s.id]) for (const t of fa.trans.filter(t => t.from === s.id)) trans.push({ from: name(s.id, o), to: name(t.to, t.out ?? ''), sym: t.sym });
    const start = name(fa.start, split[fa.start][0]);
    const moore = { kind: 'moore', states, start, trans };
    layout(moore);
    const table = `<table class="tt"><tr><th>State</th><th>Outputs on incoming transitions</th><th>Moore state(s)</th></tr>${fa.states.map(s => `<tr><th>${esc(s.id)}</th><td>${split[s.id][0] === null ? '(none)' : split[s.id].map(esc).join(', ')}</td><td>${split[s.id].map(o => esc(name(s.id, o)) + '/' + esc(o ?? '–')).join(', ')}</td></tr>`).join('')}</table>`;
    steps.push({ src: fa, fa: { ...clone(moore), trans: [] }, table, text: '<b>Split states by incoming output.</b> In a Moore machine a state has one fixed output. Look at every transition entering each state: if they print different outputs, the state is split into one copy per output (e.g. Q1 with output 0 becomes <b>Q10</b>). A state with no incoming transitions keeps one copy with no output (–).' });
    for (const s of fa.states) {
      steps.push({
        src: fa, srcHl: { states: [s.id] }, fa: clone(moore), hl: { states: split[s.id].map(o => name(s.id, o)), edges: trans.filter(t => split[s.id].some(o => name(s.id, o) === t.from)).map(t => [t.from, t.to]) },
        text: `<b>Transitions out of ${split[s.id].map(o => esc(name(s.id, o))).join(', ')}.</b> Every copy has the same outgoing moves as ${esc(s.id)}. A move <code>${esc(s.id)} -a/o→ p</code> goes to the copy of p whose output is o.`,
      });
    }
    void ix;
    steps.push({ src: fa, fa: clone(moore), text: `<b>Done.</b> ${fa.states.length} Mealy states → <b>${states.length}</b> Moore states. Start state: <b>${esc(start)}</b>.`, table: tableHTML(moore) });
    return { fa: moore, steps };
  }

  // ---------- 5-tuple JSON ----------
  function toTuple(fa) {
    const t = { Q: fa.states.map(s => s.id), Sigma: alpha(fa), delta: {}, q0: fa.start, F: fa.states.filter(s => s.accept).map(s => s.id) };
    fa.states.forEach(s => (t.delta[s.id] = {}));
    fa.trans.forEach(tr => {
      const row = t.delta[tr.from], v = fa.kind === 'mealy' ? `${tr.to}/${tr.out ?? ''}` : tr.to;
      row[tr.sym] = row[tr.sym] === undefined ? v : [].concat(row[tr.sym], v);
    });
    if (fa.kind === 'moore') { t.lambda = Object.fromEntries(fa.states.map(s => [s.id, s.out])); delete t.F; }
    if (fa.kind === 'mealy') delete t.F;
    return t;
  }
  function fromTuple(t, kind, prev) {
    const errs = [];
    if (!Array.isArray(t.Q)) errs.push('"Q" must be a list of state names.');
    if (!Array.isArray(t.Sigma)) errs.push('"Sigma" must be a list of symbols.');
    if (errs.length) throw new Error(errs.join('\n'));
    const Q = t.Q.map(String), sig = t.Sigma.map(String);
    const fa = { kind, states: Q.map(id => ({ id, x: 0, y: 0, accept: (t.F || []).map(String).includes(id), out: kind === 'moore' ? String(t.lambda?.[id] ?? '') : '' })), start: t.q0 == null ? null : String(t.q0), trans: [], alphabet: sig };
    if (fa.start && !Q.includes(fa.start)) errs.push(`q0 "${fa.start}" is not in Q.`);
    (t.F || []).forEach(f => { if (!Q.includes(String(f))) errs.push(`Final state "${f}" is not in Q.`); });
    Object.entries(t.delta || {}).forEach(([from, row]) => {
      if (!Q.includes(from)) errs.push(`delta has row "${from}" which is not in Q.`);
      Object.entries(row || {}).forEach(([sym, v]) => {
        const s = normSym(sym);
        if (s !== EPS && !sig.includes(s)) errs.push(`Symbol "${sym}" (row ${from}) is not in Sigma.`);
        [].concat(v).filter(x => x !== null && x !== '' && x !== 'Φ').forEach(x => {
          const [to, out] = String(x).split('/');
          if (!Q.includes(to)) errs.push(`δ(${from}, ${sym}) = "${to}" is not in Q.`);
          fa.trans.push(kind === 'mealy' ? { from, to, sym: s, out: out ?? '' } : { from, to, sym: s });
        });
      });
    });
    if (errs.length) throw new Error(errs.join('\n'));
    layout(fa);
    if (prev) fa.states.forEach(s => { const p = getState(prev, s.id); if (p) Object.assign(s, { x: p.x, y: p.y }); });
    return fa;
  }

  function rename(fa0, prefix = 'q') {
    const fa = clone(fa0), map = {};
    const order = [...reachable(fa)];
    const ordered = sortIds(fa, order);
    // BFS order from start reads best
    const bfs = []; const seen = new Set([fa.start]); if (fa.start) bfs.push(fa.start);
    for (let i = 0; i < bfs.length; i++) for (const t of fa.trans) if (t.from === bfs[i] && !seen.has(t.to)) { seen.add(t.to); bfs.push(t.to); }
    fa.states.forEach(s => { if (!seen.has(s.id)) bfs.push(s.id); });
    void ordered;
    bfs.forEach((id, i) => (map[id] = prefix + i));
    fa.states.forEach(s => (s.id = map[s.id]));
    fa.trans.forEach(t => { t.from = map[t.from]; t.to = map[t.to]; });
    if (fa.start) fa.start = map[fa.start];
    return fa;
  }

  // regex → minimal DFA (used for grading)
  function regexToNFA(re) { return thompson(parseRegex(re)).fa; }

  // ---------- small NFA, like hand-drawn in class ----------
  // shortcut: greedy merge/drop, small but not proven minimal (exact min NFA is PSPACE-hard); fine for exam-size regexes.
  const same = (a, b) => findDifference(a, b, alpha(b)) === null;
    const trim = fa0 => { // drop dead states (cannot reach a final state)
      const fa = clone(fa0), live = accSet(fa);
      for (let grew = true; grew;) { grew = false; for (const t of fa.trans) if (live.has(t.to) && !live.has(t.from)) { live.add(t.from); grew = true; } }
      if (fa.start) live.add(fa.start);
      return partial(fa, fa.states.map(s => s.id).filter(id => live.has(id)));
    };
    const merge = (fa, p, q) => {
      const g = clone(fa), keep = new Set();
      g.trans = g.trans.map(t => ({ ...t, from: t.from === q ? p : t.from, to: t.to === q ? p : t.to }))
        .filter(t => { const k = t.from + '\u0001' + t.sym + '\u0001' + t.to; return !keep.has(k) && keep.add(k); });
      getState(g, p).accept = getState(g, p).accept || getState(g, q).accept;
      g.states = g.states.filter(s => s.id !== q);
      if (g.start === q) g.start = p;
      return g;
    };

  // ---------- simplified ε-NFA: the class-slide rules (x+y shares ends, xy chains, x* has 4 states) ----------
  function simplifyENFA(re) {
    const ast = parseRegex(re), steps = [];
    let n = 0;
    const mk = () => String(++n);
    const hasIn = (f, q) => f.tr.some(t => t.to === q), hasOut = (f, q) => f.tr.some(t => t.from === q);
    const join = (f, keep, drop) => { // rename state drop → keep, dropping duplicate arrows
      const seen = new Set();
      f.tr = f.tr.map(t => ({ ...t, from: t.from === drop ? keep : t.from, to: t.to === drop ? keep : t.to }))
        .filter(t => { const k = t.from + '\u0001' + t.sym + '\u0001' + t.to; return !seen.has(k) && seen.add(k); });
      f.st = f.st.filter(q => q !== drop);
    };
    function frag(node) {
      let f;
      if (node.t === 'sym' || node.t === 'eps' || node.t === 'empty') {
        const s = mk(), e = mk();
        f = { s, e, st: [s, e], tr: node.t === 'empty' ? [] : [{ from: s, to: e, sym: node.t === 'eps' ? EPS : node.v }] };
        steps.push({ f, text: node.t === 'empty' ? '<b>∅.</b> Two states, no arrow: accepts nothing.' : `<b>Symbol ${node.t === 'eps' ? 'ε' : esc(node.v)}.</b> Two states joined by one arrow.` });
      } else if (node.t === 'cat') {
        const a = frag(node.a), b = frag(node.b);
        f = { s: a.s, e: b.e, st: a.st.concat(b.st), tr: a.tr.concat(b.tr) };
        // chain directly: b's start becomes a's end (safe only if nothing loops back into b's start)
        if (!hasIn(b, b.s)) { join(f, a.e, b.s); if (f.e === b.s) f.e = a.e; steps.push({ f, hlS: [a.e], text: `<b>Concatenation ${esc(reStr(node))}.</b> Chain them: the end of <code>${esc(reStr(node.a))}</code> is the start of <code>${esc(reStr(node.b))}</code>. No ε needed.` }); }
        else { f.tr.push({ from: a.e, to: b.s, sym: EPS }); steps.push({ f, hlE: [[a.e, b.s]], text: `<b>Concatenation ${esc(reStr(node))}.</b> <code>${esc(reStr(node.b))}</code> loops back to its start, so link with ε instead of merging.` }); }
      } else if (node.t === 'alt') {
        const a = frag(node.a), b = frag(node.b);
        f = { s: a.s, e: a.e, st: a.st.concat(b.st), tr: a.tr.concat(b.tr) };
        const notes = [];
        if (!hasIn(a, a.s) && !hasIn(b, b.s)) join(f, a.s, b.s);
        else { const s = mk(); f.st.unshift(s); f.tr.push({ from: s, to: a.s, sym: EPS }, { from: s, to: b.s, sym: EPS }); f.s = s; notes.push('a branch loops back to its start, so a new start splits by ε'); }
        // shared end is only safe for an end with no arrows leaving it (x* ends loop back)
        const ao = hasOut(a, a.e), bo = hasOut(b, b.e);
        if (!ao && !bo) join(f, a.e, b.e);
        else if (!bo) { f.tr.push({ from: a.e, to: b.e, sym: EPS }); f.e = b.e; notes.push(`${a.e} has arrows leaving it, so it joins the end by ε`); }
        else if (!ao) { f.tr.push({ from: b.e, to: a.e, sym: EPS }); notes.push(`${b.e} has arrows leaving it, so it joins the end by ε`); }
        else { const e = mk(); f.st.push(e); f.tr.push({ from: a.e, to: e, sym: EPS }, { from: b.e, to: e, sym: EPS }); f.e = e; notes.push('both ends have arrows leaving them, so a new end is joined by ε'); }
        steps.push({ f, hlS: [f.s, f.e], text: `<b>Union ${esc(reStr(node))}.</b> Both parts share one start and one end, so either path can be taken.${notes.length ? ' (' + notes.join('; ') + '.)' : ''}` });
      } else if (node.t === 'star') {
        const a = frag(node.a), s = mk(), e = mk();
        f = { s, e, st: [s, ...a.st, e], tr: a.tr.concat([{ from: s, to: a.s, sym: EPS }, { from: a.e, to: e, sym: EPS }, { from: e, to: a.s, sym: EPS }, { from: s, to: e, sym: EPS }]) };
        steps.push({ f, hlS: [s, e], text: `<b>Kleene star ${esc(reStr(node))}.</b> ε into <code>${esc(reStr(node.a))}</code>, ε out to the end, ε from the end back to repeat, and ε from start to end to skip it (zero times).` });
      }
      return f;
    }
    const top = frag(ast);
    const toFA = f => layout({ kind: 'acceptor', states: f.st.map(id => ({ id, x: 0, y: 0, accept: id === f.e, out: '' })), start: f.s, trans: f.tr.map(t => ({ ...t })) });
    const out = steps.map(st => ({ fa: toFA(st.f), hl: { states: st.hlS || [], edges: st.hlE || [] }, text: st.text }));
    const fa = rename(toFA(top)); fa.alphabet = alpha(fa); layout(fa);
    out.push({ fa, text: `<b>Done.</b> Simplified ε-NFA for <code>${esc(re)}</code>: ${fa.states.length} states, ${fa.trans.filter(t => t.sym === EPS).length} ε-arrow(s), states renamed q0, q1, … in order.`, table: tableHTML(fa) });
    return { fa, steps: out };
  }

  function minimalNFA(re) {
    const reduce = (fa0, target, log) => {
      let fa = fa0;
      for (let again = true; again;) {
        again = false;
        outer: for (const s of fa.states) for (const r of fa.states) {
          if (s.id === r.id || r.id === fa.start) continue;
          const g = merge(fa, s.id, r.id);
          if (same(g, target)) { log.push(`merge ${r.id} into ${s.id}`); fa = g; again = true; break outer; }
        }
      }
      for (const t of fa.trans.slice()) {
        const g = { ...fa, trans: fa.trans.filter(x => x !== t) };
        if (same(g, target)) { log.push(`drop arrow ${t.from} –${t.sym}→ ${t.to}`); fa = g; }
      }
      return fa;
    };
    const target = minimize(subset(regexToNFA(re)).fa).fa;
    const cands = [removeEpsilon(regexToNFA(re)).fa, target].map(c => { const log = [], fa = reduce(trim(c), target, log); return { fa, log, from: trim(c) }; });
    const best = cands.reduce((a, b) => (b.fa.states.length < a.fa.states.length || (b.fa.states.length === a.fa.states.length && b.fa.trans.length < a.fa.trans.length) ? b : a));
    const fa = rename(best.fa); fa.alphabet = alpha(target); layout(fa);
    const src = best.from;
    return {
      fa,
      steps: [
        { fa: src, text: `<b>Start.</b> Take an ε-free machine for <code>${esc(re)}</code> (${best === cands[0] ? 'the NFA after ε-removal' : 'the minimal DFA'}) and delete dead states (states that can never reach a final state). An NFA may leave transitions out, so no Φ is needed.`, table: tableHTML(src) },
        { fa: clone(fa), text: `<b>Shrink.</b> Merge states and drop arrows, keeping each change only if the language stays the same:<br>${best.log.length ? best.log.map(esc).join('<br>') : 'nothing to merge.'}<br>Result: <b>${fa.states.length}</b> states, <b>${fa.trans.length}</b> arrows (minimal DFA had ${target.states.length} states).`, table: tableHTML(fa) },
      ],
    };
  }

  const api = { minimalNFA, simplifyENFA, EPS, normSym, clone, alpha, hasEps, closure, move, classify, tokenize, simulate, accepts, findDifference, layout, M, partial, tableHTML, tupleText, removeEpsilon, reachable, dropUnreachable, subset, complete, minimize, parseRegex, reStr, thompson, stateElimination, runTransducer, mooreToMealy, mealyToMoore, toTuple, fromTuple, rename, regexToNFA, setName, getState, esc };
  if (typeof module !== 'undefined') module.exports = api; else root.FA = api;
})(this);
