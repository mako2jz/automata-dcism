(function () {
  const { LESSONS, EXAMPLES } = COURSE;
  const esc = FA.esc;
  const $ = (sel, root = document) => root.querySelector(sel);
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked: progress just isn't saved */ } },
  };
  const PG_KEY = 'atfl-playground', PROG_KEY = 'atfl-progress';
  const openInPlayground = fa => { store.set(PG_KEY, FA.clone(fa)); location.hash = '#/playground'; };

  const I = {
    first: '<path d="M18 6 9 12l9 6V6zM6 6v12"/>', prev: '<path d="M15 6l-6 6 6 6"/>', next: '<path d="M9 6l6 6-6 6"/>',
    last: '<path d="M6 6l9 6-9 6V6zM18 6v12"/>', play: '<path d="M7 5v14l12-7z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  };
  const ico = k => `<svg class="ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

  // ---------------- Stepper ----------------
  function unionBox(fas, optsFor) {
    let box = null;
    fas.forEach((fa, i) => {
      if (!fa) return;
      const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const b = Draw.drawFA(tmp, fa, optsFor ? optsFor(i) : {});
      box = box ? { minX: Math.min(box.minX, b.minX), minY: Math.min(box.minY, b.minY), maxX: Math.max(box.maxX, b.maxX), maxY: Math.max(box.maxY, b.maxY) } : b;
    });
    return box;
  }

  function Stepper(steps, { title = '', onLoad } = {}) {
    const root = h(`<section class="stepper" tabindex="0" aria-label="${esc(title)} step-by-step">
      <header class="st-head"><h4>${esc(title)}</h4><span class="st-count" aria-live="polite"></span></header>
      <div class="st-diagrams"><figure class="st-src"><figcaption>Input machine</figcaption><svg></svg></figure><figure class="st-main"><figcaption>Result so far</figcaption><svg></svg></figure></div>
      <div class="st-text"></div><div class="st-table"></div>
      <div class="st-controls">
        <button type="button" data-a="first" aria-label="First step" title="First step">${ico('first')}</button>
        <button type="button" data-a="prev">${ico('prev')} Prev</button>
        <input type="range" min="0" max="${steps.length - 1}" value="0" aria-label="Step">
        <button type="button" data-a="next" class="primary">Next ${ico('next')}</button>
        <button type="button" data-a="last" aria-label="Last step" title="Last step">${ico('last')}</button>
        <button type="button" data-a="play">${ico('play')} Play</button>
        ${onLoad ? '<button type="button" data-a="load">Open result in Playground</button>' : ''}
      </div></section>`);
    const hasSrc = steps.some(s => s.src);
    if (!hasSrc) { root.querySelector('.st-src').remove(); root.querySelector('.st-main figcaption').remove(); }
    const srcSvg = root.querySelector('.st-src svg'), mainSvg = root.querySelector('.st-main svg');
    Draw.panZoom(mainSvg, { host: mainSvg.parentNode });
    if (hasSrc) Draw.panZoom(srcSvg, { host: srcSvg.parentNode });
    const mainBox = unionBox(steps.map(s => s.fa));
    const srcBox = hasSrc ? unionBox(steps.map(s => s.src)) : null;
    let i = 0, timer = null;
    const range = root.querySelector('input[type=range]');
    function show(n) {
      i = Math.max(0, Math.min(steps.length - 1, n));
      const s = steps[i];
      Draw.drawFA(mainSvg, s.fa, { hl: s.hl, groups: s.groups });
      Draw.fitView(mainSvg, mainBox, { pad: 20 });
      if (hasSrc && s.src) { Draw.drawFA(srcSvg, s.src, { hl: s.srcHl }); Draw.fitView(srcSvg, srcBox, { pad: 20 }); }
      root.querySelector('.st-text').innerHTML = s.text || '';
      root.querySelector('.st-table').innerHTML = s.table || '';
      root.querySelector('.st-count').textContent = `Step ${i + 1} / ${steps.length}`;
      range.value = i;
      root.querySelector('[data-a=prev]').disabled = root.querySelector('[data-a=first]').disabled = i === 0;
      root.querySelector('[data-a=next]').disabled = root.querySelector('[data-a=last]').disabled = i === steps.length - 1;
    }
    const stop = () => { clearInterval(timer); timer = null; root.querySelector('[data-a=play]').innerHTML = `${ico('play')} Play`; };
    root.querySelector('.st-controls').addEventListener('click', e => {
      const a = e.target.closest('button[data-a]')?.dataset.a;
      if (!a) return;
      if (a !== 'play') stop();
      if (a === 'first') show(0); if (a === 'prev') show(i - 1); if (a === 'next') show(i + 1); if (a === 'last') show(steps.length - 1);
      if (a === 'load') onLoad();
      if (a === 'play') {
        if (timer) return stop();
        if (i === steps.length - 1) show(0);
        e.target.closest('button').innerHTML = `${ico('pause')} Pause`;
        timer = setInterval(() => { if (i >= steps.length - 1 || !root.isConnected) stop(); else show(i + 1); }, 1600);
      }
    });
    range.addEventListener('input', () => { stop(); show(+range.value); });
    root.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); show(i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); show(i - 1); }
    });
    show(0);
    return root;
  }

  // ---------------- step generators that live in the UI ----------------
  function tape(syms, pos) {
    return `<div class="tape" aria-label="input tape">${syms.map((c, k) => `<span class="${k < pos ? 'done' : k === pos ? 'cur' : ''}">${esc(c)}</span>`).join('') || '<span class="cur">ε</span>'}</div>`;
  }
  function simSteps(fa, input) {
    const syms = FA.tokenize(input);
    if (fa.kind !== 'acceptor') {
      const r = FA.runTransducer(fa, syms);
      const steps = r.path.map((q, k) => ({
        fa, hl: { states: [q], edges: k ? [[r.path[k - 1], q]] : [] },
        text: tape(syms, k) + (k === 0 ? `Start in <b>${esc(q)}</b>.` : `Read <b>${esc(syms[k - 1])}</b>: ${esc(r.path[k - 1])} → <b>${esc(q)}</b>.`) +
          `<div class="outline">Output so far: <code>${esc(r.outs.slice(0, fa.kind === 'moore' ? k + 1 : k).join('') || '—')}</code></div>`,
      }));
      if (r.stuck) steps.push({ fa, hl: { states2: [r.path.at(-1)] }, text: `No transition from ${esc(r.path.at(-1))} on <b>${esc(r.stuck)}</b>. The machine is stuck.` });
      else steps.at(-1).text += `<div class="verdict ok">Final output: <code>${esc(r.outs.join(''))}</code> (${r.outs.length} symbols for ${syms.length} inputs)</div>`;
      return steps;
    }
    const F = new Set(fa.states.filter(s => s.accept).map(s => s.id));
    const sim = FA.simulate(fa, syms);
    const fmt = set => (set.size ? '{' + [...set].join(', ') + '}' : 'Φ (no states — every path died)');
    return sim.steps.map((st, k) => {
      const edges = k ? fa.trans.filter(t => st.prev.has(t.from) && t.sym === st.sym && st.moved.has(t.to)).map(t => [t.from, t.to]) : [];
      let text = tape(syms, k) + (k === 0 ? `Start in ${FA.hasEps(fa) ? 'ε*(' + esc(fa.start) + ') = ' : ''}<b>${esc(fmt(st.set))}</b>.` : `Read <b>${esc(st.sym)}</b>: ${esc(fmt(st.prev))} → <b>${esc(fmt(st.set))}</b>${FA.hasEps(fa) ? ' (including ε-moves)' : ''}.`);
      if (k === syms.length) {
        const ok = [...st.set].some(q => F.has(q));
        text += `<div class="verdict ${ok ? 'ok' : 'bad'}">${ok ? '✔ Accepted' : '✘ Rejected'}: ${ok ? 'ended in final state ' + [...st.set].filter(q => F.has(q)).join(', ') : 'no final state among ' + esc(fmt(st.set))}.</div>`;
      }
      return { fa, hl: { states: [...st.set], edges }, text };
    });
  }
  function revealSteps(fa, list) {
    const parseT = str => (str || '').split(';').map(s => s.trim()).filter(Boolean).flatMap(tok => { const [f, syms, to] = tok.split(/\s+/); return syms.split(',').map(sy => ({ f, to, sym: sy.split('/')[0] })); });
    let prevT = new Set(), prevS = new Set();
    return list.map(st => {
      const ids = st.s.split(/\s+/).filter(Boolean), ts = parseT(st.t);
      const key = t => `${t.f}|${t.sym}|${t.to}`;
      const tset = new Set(ts.map(key));
      const shown = FA.partial(fa, ids, t => tset.has(`${t.from}|${t.sym}|${t.to}`));
      // final states are only revealed from the step marked `final` (if the walkthrough has one)
      if (list.some(x => x.final) && !st.final) shown.states.forEach(s => (s.accept = false));
      const step = { fa: shown, hl: { states: ids.filter(i => !prevS.has(i)), edges: ts.filter(t => !prevT.has(key(t))).map(t => [t.f, t.to]) }, text: st.text };
      if (st.final) step.hl = { states: shown.states.filter(s => s.accept).map(s => s.id) };
      prevT = tset; prevS = new Set(ids);
      return step;
    });
  }
  // each stage has a textbook (plain) and a simplified version; the Regex lab's switch picks one
  function pipeline(re) {
    const th = FA.thompson(FA.parseRegex(re));
    const ep = FA.removeEpsilon(th.fa);
    const sb = FA.subset(ep.fa);
    const mn = FA.minimize(sb.fa);
    const sn = FA.minimalNFA(re), se = FA.simplifyENFA(re);
    return [
      { tab: 'ε-NFA', plain: { name: 'ε-NFA (Thompson)', ...th }, simple: { name: 'Simplified ε-NFA', ...se } },
      { tab: 'NFA', plain: { name: 'NFA (remove ε)', ...ep }, simple: { name: 'Minimal NFA', ...sn } },
      { tab: 'DFA', plain: { name: 'DFA (subset construction)', ...sb }, simple: { name: 'Minimal DFA', ...mn } },
    ];
  }
  function algoSteps(kind, fa, order) {
    switch (kind) {
      case 'subset': return FA.subset(fa);
      case 'eps': return FA.removeEpsilon(fa);
      case 'min': return FA.minimize(fa);
      case 'moore2mealy': return FA.mooreToMealy(fa);
      case 'mealy2moore': return FA.mealyToMoore(fa);
      case 'elim': { const r = FA.stateElimination(fa, order); return { steps: r.steps, re: r.re }; }
    }
  }

  // ---------------- small widgets ----------------
  function figure(fa, { caption, table, tuple, hl } = {}) {
    const fig = h(`<figure class="diagram"></figure>`);
    fig.appendChild(Draw.diagram(fa, { hl }));
    const extra = h(`<div class="fig-extra"></div>`);
    if (tuple) extra.appendChild(h(`<pre class="tuple">${esc(FA.tupleText(fa))}</pre>`));
    if (table) extra.appendChild(h(`<div>${FA.tableHTML(fa)}</div>`));
    if (extra.children.length) fig.appendChild(extra);
    const cap = h(`<figcaption>${caption || ''} <button type="button" class="link">Open in Playground ↗</button></figcaption>`);
    cap.querySelector('button').addEventListener('click', () => openInPlayground(fa));
    fig.appendChild(cap);
    return fig;
  }

  function regexLab(examples, host, onLoad, validate) {
    const box = h(`<div class="regex-lab">
      <form class="row"><label class="grow">Regular expression <input name="re" value="${esc(examples[0] || '(a+b)*abb')}" spellcheck="false" autocomplete="off"></label>
      <button type="button" data-ins="ε" title="Insert ε">ε</button><button type="button" data-ins="⁺" title="Insert ⁺ (one or more)">x⁺</button><button class="primary">Build</button>${validate ? '<button type="button" data-validate title="Check if this regex and the canvas machine accept the same strings">Validate against canvas</button>' : ''}</form>
      <div class="validate-out" aria-live="polite"></div>
      ${examples.length ? `<div class="chips">${examples.map(e => `<button type="button" class="chip">${esc(e)}</button>`).join('')}</div>` : ''}
      <div class="err" role="alert"></div><div class="stages"></div><div class="stage-out"></div></div>`);
    const inp = box.querySelector('input'), err = box.querySelector('.err');
    const tabs = box.querySelector('.stages'), out = box.querySelector('.stage-out'); // may be moved elsewhere by the caller
    let k = store.get('atfl-re-tab', 0), simple = store.get('atfl-re-simple', false), stages = null;
    const show = () => {
      const st = stages[k][simple ? 'simple' : 'plain'];
      tabs.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.k == k));
      const sw = tabs.querySelector('[role=switch]');
      sw.setAttribute('aria-checked', simple);
      tabs.querySelector('.stage-name').textContent = st.name;
      out.innerHTML = '';
      out.appendChild(Stepper(st.steps, { title: `${st.name} for ${inp.value}`, onLoad: () => (onLoad ? onLoad(st.fa) : openInPlayground(st.fa)) }));
    };
    const build = () => {
      err.textContent = '';
      try { stages = pipeline(inp.value); } catch (e) { err.textContent = e.message; return; }
      tabs.innerHTML = `<div class="stage-bar"><div class="tabs" role="tablist" aria-label="Machine type">${stages.map((s, n) => `<button type="button" role="tab" data-k="${n}">${esc(s.tab)}</button>`).join('')}</div>
        <button type="button" class="switch" role="switch" aria-checked="false"><span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>Simplified</button></div>
        <p class="stage-name muted small" aria-live="polite"></p>`;
      tabs.querySelectorAll('[role=tab]').forEach(b => b.addEventListener('click', () => { k = +b.dataset.k; store.set('atfl-re-tab', k); show(); }));
      tabs.querySelector('[role=switch]').addEventListener('click', () => { simple = !simple; store.set('atfl-re-simple', simple); show(); });
      show();
    };
    box.querySelector('form').addEventListener('submit', e => { e.preventDefault(); build(); });
    box.querySelectorAll('[data-ins]').forEach(b => b.addEventListener('click', () => { inp.setRangeText(b.dataset.ins, inp.selectionStart, inp.selectionEnd, 'end'); inp.focus(); }));
    box.querySelector('[data-validate]')?.addEventListener('click', () => validate(inp.value, box.querySelector('.validate-out')));
    box.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { inp.value = c.textContent; build(); }));
    host.appendChild(box);
    build();
    return box;
  }

  function algoBlock(sec) {
    const wrap = h(`<div class="algo"></div>`);
    if (sec.table) wrap.appendChild(h(`<div>${FA.tableHTML(sec.fa)}</div>`));
    const holder = h(`<div></div>`);
    const run = order => {
      holder.innerHTML = '';
      try {
        const r = algoSteps(sec.algo, sec.fa, order);
        holder.appendChild(Stepper(r.steps, { title: sec.title, onLoad: r.fa ? () => openInPlayground(r.fa) : null }));
      } catch (e) { holder.appendChild(h(`<p class="err">${esc(e.message)}</p>`)); }
    };
    if (sec.algo === 'elim') {
      const f = h(`<form class="row"><label>Elimination order (optional, comma-separated) <input name="order" placeholder="e.g. B" spellcheck="false"></label><button class="primary">Run</button></form>`);
      f.addEventListener('submit', e => { e.preventDefault(); run(f.order.value.split(/[\s,]+/).filter(Boolean)); });
      wrap.appendChild(f);
    }
    wrap.appendChild(holder);
    run();
    return wrap;
  }

  // ---------------- Quiz ----------------
  const targetFA = t => (typeof t === 'string' ? FA.regexToNFA(t) : t);
  const norm = (s, mode) => {
    const x = String(s).trim().replace(/^\{|\}$/g, '');
    return mode === 'set' ? x.split(/[\s,{}]+/).filter(Boolean).map(v => v.toLowerCase()).sort().join(',') : x.replace(/\s+/g, '').toLowerCase();
  };
  function diffMsg(d, what) {
    const w = d.str === '' ? 'the empty string ε' : `<code>${esc(d.str)}</code>`;
    return d.firstAccepts ? `Your ${what} accepts ${w}, but it should be rejected.` : `Your ${what} rejects ${w}, but it should be accepted.`;
  }

  function renderQuiz(lesson, host) {
    const prog = store.get(PROG_KEY, {});
    const mine = prog[lesson.id] = prog[lesson.id] || {};
    const score = h(`<p class="score" aria-live="polite"></p>`);
    const updScore = () => {
      const n = Object.values(mine).filter(Boolean).length;
      score.innerHTML = `Score: <b>${n} / ${lesson.quiz.length}</b>${n === lesson.quiz.length ? ' — lesson complete' : ''}`;
      store.set(PROG_KEY, prog); renderNav();
    };
    host.appendChild(score);
    lesson.quiz.forEach((q, qi) => {
      const card = h(`<div class="qcard ${mine[qi] ? 'done' : ''}"><div class="qnum">Q${qi + 1}</div><div class="qbody"><div class="qtext">${q.q}</div></div></div>`);
      const body = card.querySelector('.qbody');
      if (q.fa) body.appendChild(figure(q.fa, { table: q.showTable }));
      const fb = h(`<div class="feedback" role="status" aria-live="polite"></div>`);
      const setResult = (ok, msg) => {
        fb.className = 'feedback ' + (ok ? 'ok' : 'bad'); fb.innerHTML = (ok ? '✔ Correct. ' : '✘ Not quite. ') + (msg || '');
        if (ok) { mine[qi] = true; card.classList.add('done'); updScore(); }
      };
      const actions = h(`<div class="row"><button type="button" class="primary">Check</button></div>`);
      let check;
      if (q.type === 'mcq') {
        const name = `q${lesson.id}-${qi}`;
        body.appendChild(h(`<fieldset class="opts"><legend class="sr">Choose one</legend>${q.options.map((o, k) => `<label><input type="radio" name="${name}" value="${k}"> ${o}</label>`).join('')}</fieldset>`));
        check = () => {
          const v = body.querySelector(`input[name="${name}"]:checked`);
          if (!v) return setResult(false, 'Pick an option first.');
          +v.value === q.answer ? setResult(true, q.explain) : setResult(false, 'Try again.');
        };
      } else if (q.type === 'text' || q.type === 'regex') {
        const inp = h(`<input class="answer" spellcheck="false" autocomplete="off" aria-label="Your answer" placeholder="${q.type === 'regex' ? 'e.g. (0+1)*01' : 'Your answer'}">`);
        body.appendChild(inp);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
        if (q.type === 'text') check = () => {
          const ans = typeof q.answer === 'function' ? q.answer() : q.answer;
          norm(inp.value, q.mode) === norm(ans, q.mode) ? setResult(true, q.explain) : setResult(false, inp.value.trim() ? 'Check your work and try again.' : 'Type an answer first.');
        };
        else check = () => {
          let fa;
          try { fa = FA.regexToNFA(inp.value); } catch (e) { return setResult(false, esc(e.message)); }
          const d = FA.findDifference(fa, targetFA(q.target));
          d ? setResult(false, diffMsg(d, 'expression')) : setResult(true, 'Your expression describes exactly the right language.');
        };
      } else if (q.type === 'draw') {
        const edHost = h(`<div></div>`);
        body.appendChild(edHost);
        const ed = new Draw.Editor(edHost, null, { height: 340 });
        const sol = h(`<button type="button">Show a solution</button>`);
        actions.appendChild(sol);
        const solBox = h(`<div class="solution"></div>`);
        sol.addEventListener('click', () => {
          const t = targetFA(q.target);
          const ans = FA.rename(FA.minimize(FA.subset(FA.removeEpsilon(t).fa).fa).fa);
          solBox.innerHTML = '<p class="muted">One correct answer (the minimal DFA):</p>';
          solBox.appendChild(figure(FA.layout(ans)));
        });
        check = () => {
          const fa = ed.fa, c = FA.classify(fa);
          if (!fa.states.length) return setResult(false, 'Draw some states first.');
          if (!fa.start) return setResult(false, 'Mark a start state.');
          if (q.kind === 'dfa' && !c.type.startsWith('DFA')) return setResult(false, `This is an ${c.type}, but a DFA is required. ${esc(c.issues[0] || '')}`);
          if (q.kind === 'noeps' && FA.hasEps(fa)) return setResult(false, 'Remove the ε-transitions.');
          const d = FA.findDifference(fa, targetFA(q.target), q.sigma || []);
          if (d) return setResult(false, diffMsg(d, 'machine'));
          const max = typeof q.maxStates === 'function' ? q.maxStates() : q.maxStates;
          if (max && fa.states.length > max) return setResult(false, `It accepts the right language, but has ${fa.states.length} states. The minimum is ${max}.`);
          setResult(true, `Your machine accepts exactly the right language.${c.type === 'DFA (partial)' ? ' (Some transitions are missing; a complete DFA would send them to a dead state.)' : ''}`);
        };
        body.appendChild(actions); body.appendChild(fb); body.appendChild(solBox);
      }
      if (q.type !== 'draw') { body.appendChild(actions); body.appendChild(fb); }
      actions.querySelector('.primary').addEventListener('click', () => check());
      host.appendChild(card);
    });
    updScore();
  }

  // ---------------- Pages ----------------
  const main = $('#main');

  function renderNav() {
    const prog = store.get(PROG_KEY, {});
    $('#nav-lessons').innerHTML = LESSONS.map(l => {
      const n = Object.values(prog[l.id] || {}).filter(Boolean).length;
      return `<li><a href="#/lesson/${l.id}" data-route="lesson/${l.id}"><span class="code">${l.code}</span> ${esc(l.title)}<span class="prog ${n === l.quiz.length ? 'full' : ''}" aria-label="${n} of ${l.quiz.length} quiz questions correct">${n}/${l.quiz.length}</span></a></li>`;
    }).join('');
    const r = location.hash.slice(2) || 'home';
    document.querySelectorAll('[data-route]').forEach(a => a.setAttribute('aria-current', a.dataset.route === r ? 'page' : 'false'));
  }

  function renderHome() {
    main.innerHTML = `
      <header class="hero"><h1>Automata &amp; Formal Languages — Study Suite</h1>
      <p>Interactive lessons LE1–LE8, step-by-step walkthroughs of every construction, quizzes you can answer by drawing, and a playground for building your own machines.</p>
      <p><a class="btn primary" href="#/lesson/1">Start with LE1</a> <a class="btn" href="#/playground">Open the Playground</a></p></header>
      <h2>Three ways to construct a finite automaton</h2>
      <div class="cards">
        <article class="card"><h3>1. Direct design</h3><p>Build the machine from the language rules: define L, choose states as <i>memory</i>, set Σ, pick q₀ and F, then define δ.</p><p><a href="#/lesson/1">LE1 DFA</a> · <a href="#/lesson/2">LE2 NFA</a></p></article>
        <article class="card"><h3>2. From a regular expression</h3><p>Thompson's construction builds an ε-NFA. Removing ε (via ε-closures) gives an NFA, and subset construction gives a DFA.</p><p><a href="#/lesson/8">LE8 Regex</a> · <a href="#/lesson/4">LE4 ε-NFA</a> · <a href="#/lesson/3">LE3 NFA→DFA</a></p></article>
        <article class="card"><h3>3. Transform &amp; minimize</h3><p>NFA → DFA, minimize by merging indistinguishable states, or add outputs to get Moore / Mealy machines.</p><p><a href="#/lesson/5">LE5 Minimize</a> · <a href="#/lesson/6">LE6</a> · <a href="#/lesson/7">LE7 Moore/Mealy</a></p></article>
      </div>
      <h2>Four ways to build a diagram in the Playground</h2>
      <div class="cards four">
        <article class="card"><h3>Canvas</h3><p>Click to place states, double-click for final, drag arrows between states.</p></article>
        <article class="card"><h3>Regular expression</h3><p>Type <code>(a+b)*abb</code> and step through ε-NFA → NFA → DFA → minimal DFA.</p></article>
        <article class="card"><h3>Transition table</h3><p>Edit the grid. Every cell updates the diagram right away.</p></article>
        <article class="card"><h3>5-tuple (JSON)</h3><p>Write (Q, Σ, δ, q₀, F) directly and render the exact model.</p></article>
      </div>
      <h2>Lessons</h2>
      <div class="cards">${LESSONS.map(l => `<a class="card lesson-card" href="#/lesson/${l.id}"><span class="code">${l.code}</span><h3>${esc(l.title)}</h3><p>${esc(l.blurb)}</p></a>`).join('')}</div>`;
  }

  function renderLesson(id) {
    const l = LESSONS.find(x => x.id === id);
    if (!l) return renderHome();
    main.innerHTML = `<header class="lesson-head"><span class="code">${l.code}</span><h1>${esc(l.title)}</h1><p class="muted">${esc(l.blurb)}</p></header><div class="lesson-body"></div>
      <section class="quiz" aria-labelledby="quiz-h"><h2 id="quiz-h">Quiz — ${esc(l.title)}</h2><div class="quiz-body"></div></section>
      <nav class="pager">${id > 1 ? `<a class="btn" href="#/lesson/${id - 1}">← ${esc(LESSONS[id - 2].title)}</a>` : '<span></span>'}${id < LESSONS.length ? `<a class="btn" href="#/lesson/${id + 1}">${esc(LESSONS[id].title)} →</a>` : '<a class="btn" href="#/playground">Playground →</a>'}</nav>`;
    const body = $('.lesson-body', main);
    for (const sec of l.sections) {
      if (sec.h) body.appendChild(h(`<h2>${esc(sec.h)}</h2>`));
      else if (sec.p) body.appendChild(h(`<div class="prose">${sec.p}</div>`));
      else if (sec.row) { const r = h(`<div class="fig-row"></div>`); sec.row.forEach(x => r.appendChild(figure(x.fa, x))); body.appendChild(r); }
      else if (sec.algo) body.appendChild(algoBlock(sec));
      else if (sec.fa) body.appendChild(figure(sec.fa, sec));
      else if (sec.table) body.appendChild(h(`<div>${FA.tableHTML(sec.table)}</div>`));
      else if (sec.sim) body.appendChild(simBlock(sec.sim, sec.input, sec.title));
      else if (sec.reveal) body.appendChild(Stepper(revealSteps(sec.reveal, sec.steps), { title: sec.title, onLoad: () => openInPlayground(sec.reveal) }));
      else if (sec.regexLab) regexLab(sec.regexLab, body);
    }
    renderQuiz(l, $('.quiz-body', main));
  }

  function simBlock(fa, input, title) {
    const wrap = h(`<div class="sim"><form class="row"><label>Input string <input name="w" value="${esc(input)}" spellcheck="false" autocomplete="off"></label><button class="primary">Run</button></form><div></div></div>`);
    const holder = wrap.lastElementChild;
    const run = w => { holder.innerHTML = ''; holder.appendChild(Stepper(simSteps(fa, w), { title: `${title || 'Simulate'}: “${w}”` })); };
    wrap.querySelector('form').addEventListener('submit', e => { e.preventDefault(); run(e.target.w.value); });
    run(input);
    return wrap;
  }

  // ---------------- Playground ----------------
  function renderPlayground() {
    const saved = store.get(PG_KEY, null) || FA.clone(COURSE.X.le3ex1);
    main.innerHTML = `
      <header class="pg-head"><h1>Playground</h1>
        <div class="row">
          <label>Machine type <select name="kind"><option value="acceptor">Acceptor (DFA / NFA / ε-NFA)</option><option value="moore">Moore machine</option><option value="mealy">Mealy machine</option></select></label>
          <label>Load example <select name="ex"><option value="">— choose —</option>${EXAMPLES.map(([n], k) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></label>
          <span class="classify"></span>
        </div></header>
      <div class="pg-main"><div class="pg-editor"></div>
        <aside class="pg-side"><div class="tabs" role="tablist">${['Table', '5-Tuple', 'Regex', 'Test', 'Convert'].map(t => `<button type="button" role="tab" data-tab="${t}">${t}</button>`).join('')}</div><div class="pg-panel" role="tabpanel"></div></aside></div>
      <section class="pg-output" aria-live="polite"></section>`;
    const kindSel = $('[name=kind]', main), exSel = $('[name=ex]', main), panel = $('.pg-panel', main), output = $('.pg-output', main);
    let tab = store.get('atfl-pg-tab', 'Table');
    const ed = new Draw.Editor($('.pg-editor', main), saved, { height: 480, onChange: () => sync('editor') });
    kindSel.value = ed.fa.kind;
    function sync(from) {
      store.set(PG_KEY, ed.fa);
      kindSel.value = ed.fa.kind;
      const c = FA.classify(ed.fa);
      $('.classify', main).innerHTML = ed.fa.kind === 'acceptor' ? `Currently: <b>${esc(c.type)}</b>` : `Currently: <b>${ed.fa.kind === 'moore' ? 'Moore' : 'Mealy'} machine</b>`;
      // Regex/Test panels read ed.fa when run; re-rendering them would wipe their results
      if (['Table', '5-Tuple', 'Convert'].includes(tab) && from !== tab) renderPanel();
    }
    const setFA = (fa, msg) => { ed.set(FA.clone(fa), { keepHistory: true }); sync('load'); if (msg) flash(msg); };
    const flash = msg => { const n = h(`<div class="toast" role="status">${esc(msg)}</div>`); document.body.appendChild(n); setTimeout(() => n.remove(), 2200); };
    kindSel.addEventListener('change', () => {
      const fa = ed.fa;
      fa.kind = kindSel.value;
      if (fa.kind === 'mealy') fa.trans.forEach(t => (t.out = t.out ?? '0'));
      if (fa.kind === 'moore') fa.states.forEach(s => (s.out = s.out || '0'));
      setFA(fa);
      renderPanel();
    });
    exSel.addEventListener('change', () => { if (exSel.value !== '') setFA(EXAMPLES[+exSel.value][1], 'Loaded: ' + EXAMPLES[+exSel.value][0]); exSel.value = ''; });
    $('.pg-side .tabs', main).addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; store.set('atfl-pg-tab', tab); renderPanel(); } });
    const showOutput = (title, steps, result, resultLabel = 'Load result into editor') => {
      output.innerHTML = '';
      const st = Stepper(steps, { title });
      if (result) {
        const b = h(`<button type="button" class="primary">${esc(resultLabel)}</button>`);
        b.addEventListener('click', () => setFA(result, 'Result loaded into the editor (Undo restores the previous machine).'));
        st.querySelector('.st-controls').appendChild(b);
      }
      output.appendChild(st);
      st.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    function renderPanel() {
      $('.pg-side .tabs', main).querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
      panel.innerHTML = '';
      ({ Table: tablePanel, '5-Tuple': tuplePanel, Regex: regexPanel, Test: testPanel, Convert: convertPanel })[tab]();
    }

    function tablePanel() {
      const fa = ed.fa, mealy = fa.kind === 'mealy', moore = fa.kind === 'moore';
      const sig = FA.alpha(fa).concat(FA.hasEps(fa) || panel.dataset.eps ? [FA.EPS] : []);
      const cell = (q, a) => fa.trans.filter(t => t.from === q && t.sym === a).map(t => (mealy ? `${t.to}/${t.out ?? ''}` : t.to)).join(', ');
      panel.innerHTML = `<p class="muted small">Rows are states, columns are symbols. Cells hold destination state(s), comma-separated${mealy ? ', written as <code>state/output</code>' : ''}. Leave empty for Φ. Unknown state names are created automatically.</p>
        <div class="tbl-wrap"><table class="tt edit"><thead><tr><th title="Start">→</th>${fa.kind === 'acceptor' ? '<th title="Final">*</th>' : ''}<th>State</th>${sig.map(a => `<th>${esc(a)}</th>`).join('')}${moore ? '<th>Output</th>' : ''}<th></th></tr></thead>
        <tbody>${fa.states.map(s => `<tr data-q="${esc(s.id)}"><td><input type="radio" name="tstart" aria-label="Start ${esc(s.id)}" ${fa.start === s.id ? 'checked' : ''}></td>${fa.kind === 'acceptor' ? `<td><input type="checkbox" data-acc aria-label="Final ${esc(s.id)}" ${s.accept ? 'checked' : ''}></td>` : ''}<th>${esc(s.id)}</th>${sig.map(a => `<td><input data-sym="${esc(a)}" value="${esc(cell(s.id, a))}" aria-label="δ(${esc(s.id)}, ${esc(a)})" spellcheck="false"></td>`).join('')}${moore ? `<td><input data-out value="${esc(s.out ?? '')}" aria-label="Output of ${esc(s.id)}"></td>` : ''}<td><button type="button" class="icon danger" data-delrow aria-label="Delete ${esc(s.id)}">✕</button></td></tr>`).join('')}</tbody></table></div>
        <div class="row"><button type="button" data-addrow>+ State</button>
        <form class="row inline" data-addsym><input name="sym" placeholder="symbol" size="6" aria-label="New symbol"><button>+ Symbol</button></form>
        ${!FA.hasEps(fa) && fa.kind === 'acceptor' ? '<button type="button" data-epscol>+ ε column</button>' : ''}</div>`;
      const commit = () => { ed.set(ed.fa, { keepHistory: false }); sync('Table'); tablePanel(); };
      const ensure = id => { if (!fa.states.some(s => s.id === id)) { const mx = Math.max(60, ...fa.states.map(s => s.x)); fa.states.push({ id, x: mx + 140, y: 120 + (fa.states.length % 3) * 100, accept: false, out: '' }); } };
      panel.querySelectorAll('tbody tr').forEach(tr => {
        const q = tr.dataset.q, s = fa.states.find(x => x.id === q);
        tr.querySelector('[name=tstart]').addEventListener('change', () => { ed.snapshot(); fa.start = q; commit(); });
        tr.querySelector('[data-acc]')?.addEventListener('change', e => { ed.snapshot(); s.accept = e.target.checked; commit(); });
        tr.querySelector('[data-out]')?.addEventListener('change', e => { ed.snapshot(); s.out = e.target.value.trim(); commit(); });
        tr.querySelector('[data-delrow]').addEventListener('click', () => { ed.snapshot(); fa.states = fa.states.filter(x => x.id !== q); fa.trans = fa.trans.filter(t => t.from !== q && t.to !== q); if (fa.start === q) fa.start = fa.states[0]?.id ?? null; commit(); });
        tr.querySelectorAll('[data-sym]').forEach(inp => inp.addEventListener('change', () => {
          ed.snapshot();
          const a = inp.dataset.sym;
          fa.trans = fa.trans.filter(t => !(t.from === q && t.sym === a));
          inp.value.split(',').map(x => x.trim()).filter(x => x && !['Φ', '-', '–', '∅'].includes(x)).forEach(item => {
            const [to, out] = item.split('/').map(x => x.trim());
            ensure(to);
            fa.trans.push(mealy ? { from: q, to, sym: a, out: out ?? '' } : { from: q, to, sym: a });
          });
          commit();
        }));
      });
      panel.querySelector('[data-addrow]').addEventListener('click', () => { ed.snapshot(); const id = ed.newId(); ensure(id); if (!fa.start) fa.start = id; commit(); });
      panel.querySelector('[data-addsym]').addEventListener('submit', e => {
        e.preventDefault();
        const v = FA.normSym(e.target.sym.value.trim());
        if (!v) return;
        if (v === FA.EPS) { panel.dataset.eps = '1'; tablePanel(); return; }
        fa.alphabet = [...new Set([...(fa.alphabet || []), v])];
        commit();
      });
      panel.querySelector('[data-epscol]')?.addEventListener('click', () => { panel.dataset.eps = '1'; tablePanel(); });
    }

    function tuplePanel() {
      const fa = ed.fa;
      panel.innerHTML = `<p class="muted small">Edit the formal definition as JSON and press Apply. Use <code>"ε"</code> as a symbol for ε-moves and a list for several targets.${fa.kind === 'moore' ? ' <code>lambda</code> maps each state to its output.' : fa.kind === 'mealy' ? ' Targets are written <code>"state/output"</code>.' : ''}</p>
        <textarea class="code" rows="16" spellcheck="false" aria-label="5-tuple JSON">${esc(JSON.stringify(FA.toTuple(fa), null, 2))}</textarea>
        <div class="row"><button type="button" class="primary" data-apply>Apply</button><button type="button" data-reset>Reset from diagram</button></div>
        <pre class="err" role="alert"></pre><h4>Formal notation</h4><pre class="tuple">${esc(FA.tupleText(fa))}</pre>`;
      const ta = panel.querySelector('textarea'), err = panel.querySelector('.err');
      panel.querySelector('[data-apply]').addEventListener('click', () => {
        err.textContent = '';
        let obj;
        try { obj = JSON.parse(ta.value); } catch (e) { err.textContent = 'Invalid JSON: ' + e.message; return; }
        try { setFA(FA.fromTuple(obj, fa.kind, fa), 'Applied the 5-tuple.'); tuplePanel(); } catch (e) { err.textContent = e.message; }
      });
      panel.querySelector('[data-reset]').addEventListener('click', tuplePanel);
    }

    function regexPanel() {
      panel.innerHTML = `<p class="muted small">Use <code>+</code> or <code>|</code> for union, <code>*</code> for star, <code>⁺</code> for one-or-more, parentheses for grouping, and ε for the empty string. The stages appear below the editor.</p>`;
      const holder = h(`<div></div>`);
      panel.appendChild(holder);
      const lab = regexLab(['(a+b)*abb', '01*0', '(0+11)(1+00)*', 'x(yz)*'], holder, fa => setFA(fa, 'Loaded into the editor.'), validateRegex);
      // move the stepper output under the editor where there is room
      const outs = lab.querySelector('.stages'), so = lab.querySelector('.stage-out');
      output.innerHTML = ''; output.appendChild(outs); output.appendChild(so);
    }

    // regex vs canvas: equal iff no string separates them; the shortest separating string is the reason
    function validateRegex(re, box) {
      const fa = ed.fa;
      const say = (cls, html) => { box.innerHTML = `<div class="feedback ${cls}">${html}</div>`; };
      if (fa.kind !== 'acceptor') return say('bad', 'Validation works on acceptors (DFA / NFA / ε-NFA), not Moore or Mealy machines.');
      if (!fa.states.length || !FA.getState(fa, fa.start)) return say('bad', 'The canvas has no start state yet.');
      let reFA;
      try { reFA = FA.regexToNFA(re); } catch (e) { return say('bad', esc(e.message)); }
      const d = FA.findDifference(fa, reFA);
      if (!d) return say('ok', `<b>Match.</b> The canvas machine accepts exactly the language of <code>${esc(re)}</code>.`);
      const missing = FA.alpha(reFA).filter(a => !FA.alpha(fa).includes(a));
      const w = d.str, shown = w === '' ? 'ε (the empty string)' : `“${esc(w)}”`;
      say('bad', `<b>Does not match.</b> Shortest string that tells them apart: <code>${shown}</code>.<br>
        The canvas <b>${d.firstAccepts ? 'accepts' : 'rejects'}</b> it, but <code>${esc(re)}</code> ${d.firstAccepts ? 'does not generate it, so it should be rejected' : 'generates it, so it should be accepted'}.
        ${missing.length ? `<br>Note: the regex uses symbol(s) <b>${esc(missing.join(', '))}</b> that never appear on the canvas.` : ''}
        <div class="row"><button type="button" data-trace>Step through ${w === '' ? 'ε' : `“${esc(w)}”`} on the canvas</button></div>`);
      box.querySelector('[data-trace]').addEventListener('click', e => { e.target.closest('.row').remove(); box.appendChild(Stepper(simSteps(ed.fa, w), { title: `Canvas on ${w === '' ? 'ε' : `“${w}”`}` })); });
    }

    function testPanel() {
      const fa = ed.fa, trans = fa.kind !== 'acceptor';
      panel.innerHTML = `<form class="col" data-one><label>Input string <input name="w" spellcheck="false" autocomplete="off" placeholder="e.g. 0101 (or 0 1 0 1 for multi-char symbols)"></label><button class="primary">Step through</button></form>
        <hr><label>Batch test (one string per line, empty line = ε)<textarea name="batch" rows="7" spellcheck="false">${trans ? 'abba\n0110' : '\n0\n1\n01\n0101\n1100'}</textarea></label>
        <button type="button" data-batch>Run all</button><ul class="batch"></ul>`;
      panel.querySelector('[data-one]').addEventListener('submit', e => { e.preventDefault(); showOutput(`Simulate “${e.target.w.value}”`, simSteps(ed.fa, e.target.w.value)); });
      panel.querySelector('[data-batch]').addEventListener('click', () => {
        panel.querySelector('.batch').innerHTML = panel.querySelector('[name=batch]').value.split('\n').map(w => {
          const syms = FA.tokenize(w);
          if (trans) { const r = FA.runTransducer(ed.fa, syms); return `<li><code>${esc(w || 'ε')}</code> → ${r.stuck ? `<span class="bad">stuck on ${esc(r.stuck)}</span>` : `<code>${esc(r.outs.join(''))}</code>`}</li>`; }
          const ok = FA.simulate(ed.fa, syms).accepted;
          return `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✔' : '✘'} <code>${esc(w || 'ε')}</code> ${ok ? 'accepted' : 'rejected'}</li>`;
        }).join('');
      });
    }

    function convertPanel() {
      const fa = ed.fa, c = FA.classify(fa);
      const btn = (id, label, desc, on = true) => `<button type="button" data-conv="${id}" ${on ? '' : 'disabled'}><b>${label}</b><span>${desc}</span></button>`;
      const run = (title, fn) => { try { const r = fn(); showOutput(title, r.steps, r.fa); } catch (e) { flash(e.message); } };
      if (fa.kind === 'acceptor') {
        panel.innerHTML = `<p>This machine is a <b>${esc(c.type)}</b>.</p>${c.issues.length ? `<ul class="issues">${c.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
          <div class="conv">${btn('eps', 'ε-NFA → NFA', 'ε-closure table method', FA.hasEps(fa))}${btn('subset', 'NFA → DFA', 'subset construction', !!fa.start)}${btn('min', 'Minimize DFA', 'k-equivalence partitioning', c.type.startsWith('DFA'))}${btn('complete', 'Complete DFA', 'add dead state Φ', c.type === 'DFA (partial)')}${btn('elim', 'FA → Regex', 'state elimination', !!fa.start)}${btn('rename', 'Rename states', 'q0, q1, … in BFS order', fa.states.length > 0)}</div>
          <label>Elimination order for FA → Regex (optional) <input name="order" placeholder="e.g. C, A, D, B" spellcheck="false"></label>`;
      } else {
        panel.innerHTML = `<p>This is a <b>${fa.kind === 'moore' ? 'Moore' : 'Mealy'} machine</b>.</p><div class="conv">${fa.kind === 'moore' ? btn('m2m', 'Moore → Mealy', 'output moves onto incoming arrows') : btn('m2o', 'Mealy → Moore', 'split states by incoming output')}${btn('rename', 'Rename states', 'q0, q1, …', fa.states.length > 0)}</div>`;
      }
      panel.querySelectorAll('[data-conv]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.conv;
        if (k === 'eps') run('ε-NFA → NFA', () => FA.removeEpsilon(ed.fa));
        if (k === 'subset') run('NFA → DFA (subset construction)', () => FA.subset(ed.fa));
        if (k === 'min') run('DFA minimization', () => FA.minimize(ed.fa));
        if (k === 'm2m') run('Moore → Mealy', () => FA.mooreToMealy(ed.fa));
        if (k === 'm2o') run('Mealy → Moore', () => FA.mealyToMoore(ed.fa));
        if (k === 'complete') { setFA(FA.complete(ed.fa).fa, 'Added dead state Φ.'); }
        if (k === 'rename') { const r = FA.rename(ed.fa); FA.layout(r); setFA(r, 'States renamed.'); }
        if (k === 'elim') run('FA → Regular expression', () => {
          const order = panel.querySelector('[name=order]').value.split(/[\s,]+/).filter(Boolean);
          const r = FA.stateElimination(ed.fa, order);
          return { steps: r.steps };
        });
      }));
    }

    sync('init');
    renderPanel();
  }

  // ---------------- Router ----------------
  function route() {
    const r = location.hash.slice(2);
    window.scrollTo(0, 0);
    const m = r.match(/^lesson\/(\d+)/);
    if (m) renderLesson(+m[1]);
    else if (r === 'playground') renderPlayground();
    else renderHome();
    renderNav();
    main.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', () => { setMenu(false); route(); });
  const menuBtn = $('#menu-btn');
  const setMenu = open => { $('.sidebar').classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $('#theme-btn').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    store.set('atfl-theme', document.documentElement.dataset.theme);
  });
  route();
})();
