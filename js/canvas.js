// SVG rendering of automata + the interactive node-and-edge editor.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const nodeLabel = (fa, s) => (fa.kind === 'moore' ? `${s.id}/${s.out ?? ''}` : s.id);
  const radius = (fa, s) => Math.max(22, nodeLabel(fa, s).length * 4.4 + 9);
  const edgeKey = (f, t) => f + '\u0000' + t;

  function edgeGroups(fa) {
    const pos = Object.fromEntries(fa.states.map(s => [s.id, s]));
    const g = new Map();
    fa.trans.forEach(t => {
      if (!pos[t.from] || !pos[t.to]) return;
      const k = edgeKey(t.from, t.to);
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(t);
    });
    return { g, pos };
  }
  const edgeLabel = (fa, ts) => ts.map(t => (fa.kind === 'mealy' ? `${t.sym}/${t.out ?? ''}` : t.sym)).join(', ');

  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  // Returns bounding box of the drawing.
  function drawFA(svg, fa, opts = {}) {
    const hl = opts.hl || {};
    const hS = new Set(hl.states || []), hS2 = new Set(hl.states2 || []);
    const hE = new Set((hl.edges || []).map(([a, b]) => edgeKey(a, b)));
    const groups = opts.groups || null; // state id -> group index (minimization colouring)
    svg.innerHTML = '';
    svg.classList.add('fa-svg');
    const root = el('g', {}, svg);
    const { g, pos } = edgeGroups(fa);
    const R = Object.fromEntries(fa.states.map(s => [s.id, radius(fa, s)]));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const grow = (x, y, pad = 0) => { minX = Math.min(minX, x - pad); minY = Math.min(minY, y - pad); maxX = Math.max(maxX, x + pad); maxY = Math.max(maxY, y + pad); };
    const edgesG = el('g', {}, root), nodesG = el('g', {}, root);

    for (const [k, ts] of g) {
      const [f, to] = k.split('\u0000');
      const a = pos[f], b = pos[to];
      const label = edgeLabel(fa, ts);
      const sel = opts.sel && opts.sel.type === 'edge' && opts.sel.from === f && opts.sel.to === to;
      const cls = 'edge' + (hE.has(k) ? ' hl' : '') + (sel ? ' sel' : '');
      let d, lx, ly;
      if (f === to) {
        const r = R[f];
        const p1 = { x: a.x - 10, y: a.y - r + 2 }, p2 = { x: a.x + 10, y: a.y - r + 2 };
        d = `M${p1.x},${p1.y} C${a.x - 36},${a.y - r - 52} ${a.x + 36},${a.y - r - 52} ${p2.x},${p2.y}`;
        lx = a.x; ly = a.y - r - 46;
      } else {
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        const nx = dy / len, ny = -dx / len; // left-hand normal (points "up" for left-to-right edges)
        let bend = g.has(edgeKey(to, f)) ? 26 : 0;
        if (!bend && fa.states.some(s => s.id !== f && s.id !== to && segDist(s, a, b) < R[s.id] + 8)) bend = 48;
        const cx = (a.x + b.x) / 2 + nx * bend * 2, cy = (a.y + b.y) / 2 + ny * bend * 2;
        const ua = Math.hypot(cx - a.x, cy - a.y) || 1, ub = Math.hypot(cx - b.x, cy - b.y) || 1;
        const sx = a.x + ((cx - a.x) / ua) * R[f], sy = a.y + ((cy - a.y) / ua) * R[f];
        const ex = b.x + ((cx - b.x) / ub) * (R[to] + 2), ey = b.y + ((cy - b.y) / ub) * (R[to] + 2);
        d = bend ? `M${sx},${sy} Q${cx},${cy} ${ex},${ey}` : `M${sx},${sy} L${ex},${ey}`;
        const mx = bend ? 0.25 * sx + 0.5 * cx + 0.25 * ex : (sx + ex) / 2, my = bend ? 0.25 * sy + 0.5 * cy + 0.25 * ey : (sy + ey) / 2;
        lx = mx + nx * 11; ly = my + ny * 11 + 4;
      }
      const grp = el('g', { class: cls, 'data-edge': k }, edgesG);
      el('path', { d, class: 'edge-hit' }, grp);
      el('path', { d, class: 'edge-line', 'marker-end': `url(#${hE.has(k) ? 'arrow-hl' : sel ? 'arrow-sel' : 'arrow'})` }, grp);
      const t = el('text', { x: lx, y: ly, class: 'edge-label', 'text-anchor': 'middle' }, grp);
      t.textContent = label;
      grow(lx - label.length * 4, ly - 12); grow(lx + label.length * 4, ly + 4);
    }

    for (const s of fa.states) {
      const r = R[s.id];
      const sel = opts.sel && opts.sel.type === 'state' && opts.sel.id === s.id;
      const cls = 'node' + (hS.has(s.id) ? ' hl' : '') + (hS2.has(s.id) ? ' hl2' : '') + (sel ? ' sel' : '') + (groups && s.id in groups ? ` grp grp${groups[s.id] % 8}` : '');
      const ng = el('g', { class: cls, 'data-state': s.id, transform: `translate(${s.x},${s.y})` }, nodesG);
      if (s.id === fa.start) el('path', { d: `M${-r - 34},0 L${-r - 2},0`, class: 'start-arrow', 'marker-end': 'url(#arrow)' }, ng);
      el('circle', { r, class: 'node-circle' }, ng);
      if (s.accept && fa.kind === 'acceptor') el('circle', { r: r - 5, class: 'node-inner' }, ng);
      const t = el('text', { class: 'node-label', 'text-anchor': 'middle', dy: '0.35em' }, ng);
      t.textContent = nodeLabel(fa, s);
      const title = el('title', {}, ng);
      title.textContent = `State ${s.id}${s.id === fa.start ? ' (start)' : ''}${s.accept ? ' (final)' : ''}`;
      grow(s.x, s.y, r + 6);
      if (s.id === fa.start) grow(s.x - r - 40, s.y);
    }
    if (!fa.states.length) { minX = 0; minY = 0; maxX = 300; maxY = 120; }
    return { minX, minY, maxX, maxY };
  }

  function fitView(svg, box, { pad = 24, minW = 0, minH = 0 } = {}) {
    let w = box.maxX - box.minX + pad * 2, h = box.maxY - box.minY + pad * 2;
    let x = box.minX - pad, y = box.minY - pad;
    if (w < minW) { x -= (minW - w) / 2; w = minW; }
    if (h < minH) { y -= (minH - h) / 2; h = minH; }
    const v = { x, y, w, h };
    if (svg._pz) { svg._pz.home = v; if (svg._pz.zoomed) return v; } // keep the user's zoom across stepper steps
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    return v;
  }

  // ---------------- Pan & zoom (viewBox based) ----------------
  const ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  };
  const icon = k => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  /* opts: host (element that gets the +/−/fit buttons), get/set (view), reset(), wheel: 'always'|'ctrl',
     autoPan(e) → true if a press should start panning, touchPan (one-finger drag pans), onPinch() */
  function panZoom(svg, opts = {}) {
    const vb = () => { const b = svg.viewBox.baseVal; return { x: b.x, y: b.y, w: b.width, h: b.height }; };
    const get = opts.get || vb;
    const set = opts.set || (v => svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`));
    const pz = svg._pz = { home: null, zoomed: false, active: false };
    const homeW = () => (pz.home || get()).w;
    const toSvg = (cx, cy) => { const p = svg.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    const zoomAt = (f, cx, cy) => {
      const v = get(); if (!v.w) return;
      f = Math.min(Math.max(f, homeW() / 6 / v.w), (homeW() * 4) / v.w); // clamp: 6× in, 4× out
      const p = cx == null ? { x: v.x + v.w / 2, y: v.y + v.h / 2 } : toSvg(cx, cy);
      set({ x: p.x - (p.x - v.x) * f, y: p.y - (p.y - v.y) * f, w: v.w * f, h: v.h * f });
      pz.zoomed = true;
    };
    const unitsPerPx = () => { const v = get(), r = svg.getBoundingClientRect(); return Math.max(v.w / (r.width || 1), v.h / (r.height || 1)); };
    const reset = opts.reset || (() => { if (pz.home) set(pz.home); });

    svg.addEventListener('wheel', e => {
      if (opts.wheel !== 'always' && !e.ctrlKey && !e.metaKey) return; // let the page scroll
      e.preventDefault();
      zoomAt(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), e.clientX, e.clientY);
    }, { passive: false });

    const touches = new Map();
    let drag = null, pinch = null;
    pz.start = e => {
      drag = { x: e.clientX, y: e.clientY, v: get(), k: unitsPerPx(), id: e.pointerId };
      pz.active = true; svg.classList.add('panning');
      try { svg.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    };
    svg.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
        drag = null; pz.active = true; opts.onPinch?.();
        e.stopImmediatePropagation(); return;
      }
      const ok = e.button === 1 || (e.button === 0 && (opts.autoPan ? opts.autoPan(e) : true) && (e.pointerType !== 'touch' || opts.touchPan));
      if (ok) { e.preventDefault(); e.stopImmediatePropagation(); pz.start(e); }
    }, true);
    svg.addEventListener('pointermove', e => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size === 2) {
        const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoomAt(pinch.d / d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d;
        e.stopImmediatePropagation(); return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      set({ ...drag.v, x: drag.v.x - (e.clientX - drag.x) * drag.k, y: drag.v.y - (e.clientY - drag.y) * drag.k });
      pz.zoomed = true; e.stopImmediatePropagation();
    }, true);
    const end = e => {
      touches.delete(e.pointerId);
      if (pinch && touches.size < 2) { pinch = null; if (!touches.size) pz.active = false; e.stopImmediatePropagation(); return; }
      if (drag && e.pointerId === drag.id) { drag = null; pz.active = false; svg.classList.remove('panning'); e.stopImmediatePropagation(); }
    };
    svg.addEventListener('pointerup', end, true);
    svg.addEventListener('pointercancel', end, true);

    if (opts.host) {
      const bar = document.createElement('div');
      bar.className = 'pz-ctrl';
      bar.innerHTML = `<button type="button" data-z="in" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><button type="button" data-z="out" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button><button type="button" data-z="fit" aria-label="Fit diagram to view" title="Fit to view">${icon('fit')}</button>`;
      bar.addEventListener('click', e => {
        const z = e.target.closest('[data-z]')?.dataset.z;
        if (z === 'in') zoomAt(1 / 1.25); else if (z === 'out') zoomAt(1.25); else if (z === 'fit') { pz.zoomed = false; reset(); }
      });
      opts.host.classList.add('pz');
      opts.host.appendChild(bar);
    }
    return pz;
  }

  // Static diagram: returns a wrapper with the <svg> and zoom controls
  function diagram(fa, opts = {}) {
    const wrap = document.createElement('div');
    const svg = el('svg', { role: 'img', 'aria-label': opts.label || 'State diagram' }, wrap);
    panZoom(svg, { host: wrap });
    const box = drawFA(svg, fa, opts);
    fitView(svg, box, { minW: opts.minW || 0, minH: opts.minH || 0 });
    return wrap;
  }

  // ---------------- Editor ----------------
  const MODES = [
    { id: 'select', key: 'v', label: 'Select / Move', hint: 'Drag states to move them. Click a state or arrow to edit it. Double-click a state to toggle final. Double-click empty space to add a state. Drag empty space to pan, scroll to zoom.' },
    { id: 'state', key: 's', label: 'Add state', hint: 'Click empty space to place a new state.' },
    { id: 'edge', key: 't', label: 'Add transition', hint: 'Press on a state and drag to another state (or release on the same state for a self-loop). Then type the symbol(s).' },
    { id: 'delete', key: 'd', label: 'Delete', hint: 'Click a state or transition to delete it.' },
  ];

  class Editor {
    constructor(host, fa, { onChange = () => {}, height = 440, kind } = {}) {
      this.host = host; this.onChange = onChange;
      this.fa = fa || { kind: kind || 'acceptor', states: [], start: null, trans: [] };
      this.mode = 'select'; this.sel = null; this.hl = {};
      host.classList.add('editor');
      host.innerHTML = `
        <div class="ed-toolbar" role="toolbar" aria-label="Diagram tools">
          ${MODES.map(m => `<button type="button" data-mode="${m.id}" title="${m.label} (${m.key.toUpperCase()})">${m.label} <kbd>${m.key.toUpperCase()}</kbd></button>`).join('')}
          <span class="sep"></span>
          <button type="button" data-act="layout" title="Arrange states automatically">Auto-layout</button>
          <button type="button" data-act="undo" title="Undo (Ctrl+Z)">Undo</button>
          <button type="button" data-act="clear" class="danger">Clear</button>
        </div>
        <div class="ed-hint" aria-live="polite"></div>
        <div class="ed-body">
          <div class="ed-canvas"><svg class="ed-svg" tabindex="0" aria-label="Automaton drawing canvas" style="height:${height}px"></svg></div>
          <div class="ed-inspector"></div>
        </div>`;
      this.svg = host.querySelector('.ed-svg');
      this.insp = host.querySelector('.ed-inspector');
      this.hint = host.querySelector('.ed-hint');
      this.history = [];
      this.pz = panZoom(this.svg, {
        host: host.querySelector('.ed-canvas'), wheel: 'always', autoPan: () => false,
        get: () => this.view, set: v => { this.view = v; this.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); },
        reset: () => { this.fit(); this.render(); },
        onPinch: () => { this.drag = null; this.temp?.remove(); this.temp = null; },
      });
      host.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => this.setMode(b.dataset.mode)));
      host.querySelector('[data-act=layout]').addEventListener('click', () => { this.snapshot(); FA.layout(this.fa); this.fit(); this.changed(); });
      host.querySelector('[data-act=undo]').addEventListener('click', () => this.undo());
      host.querySelector('[data-act=clear]').addEventListener('click', () => {
        if (this.fa.states.length && !confirm('Remove every state and transition?')) return;
        this.snapshot(); this.fa.states = []; this.fa.trans = []; this.fa.start = null; this.sel = null; this.changed();
      });
      this.bind();
      this.setMode('select');
      this.fit();
      this.render();
    }
    snapshot() { this.history.push(JSON.stringify(this.fa)); if (this.history.length > 60) this.history.shift(); }
    undo() { const h = this.history.pop(); if (!h) return; this.fa = JSON.parse(h); this.sel = null; this.changed(); }
    set(fa, { keepHistory } = {}) { if (keepHistory) this.snapshot(); this.fa = fa; this.sel = null; this.fit(); this.render(); }
    setMode(m) {
      this.mode = m;
      this.host.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
      this.hint.textContent = MODES.find(x => x.id === m).hint;
      this.svg.dataset.mode = m;
    }
    fit() {
      const tmp = document.createElementNS(NS, 'svg');
      const box = drawFA(tmp, this.fa);
      if (this.pz) this.pz.zoomed = false;
      this.view = fitView(tmp, box, { pad: 50, minW: this.svg.clientWidth || 760, minH: this.svg.clientHeight || 420 }); // 1 unit ≈ 1px
    }
    changed() { this.render(); this.onChange(this.fa); }
    render() {
      drawFA(this.svg, this.fa, { sel: this.sel, hl: this.hl });
      this.svg.setAttribute('viewBox', `${this.view.x} ${this.view.y} ${this.view.w} ${this.view.h}`);
      if (this.temp) this.svg.appendChild(this.temp);
      this.renderInspector();
    }
    pt(e) {
      const p = this.svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(this.svg.getScreenCTM().inverse());
    }
    stateAt(p) { return this.fa.states.find(s => Math.hypot(s.x - p.x, s.y - p.y) <= radius(this.fa, s) + 4); }
    newId() { let i = 0; while (this.fa.states.some(s => s.id === 'q' + i)) i++; return 'q' + i; }
    addState(p) {
      this.snapshot();
      const s = { id: this.newId(), x: Math.round(p.x), y: Math.round(p.y), accept: false, out: '' };
      this.fa.states.push(s);
      if (!this.fa.start) this.fa.start = s.id;
      this.sel = { type: 'state', id: s.id };
      this.changed();
    }
    deleteSel(target = this.sel) {
      if (!target) return;
      this.snapshot();
      if (target.type === 'state') {
        this.fa.states = this.fa.states.filter(s => s.id !== target.id);
        this.fa.trans = this.fa.trans.filter(t => t.from !== target.id && t.to !== target.id);
        if (this.fa.start === target.id) this.fa.start = this.fa.states[0]?.id ?? null;
      } else this.fa.trans = this.fa.trans.filter(t => !(t.from === target.from && t.to === target.to));
      this.sel = null; this.changed();
    }
    bind() {
      const svg = this.svg;
      svg.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        const p = this.pt(e);
        const nEl = e.target.closest('[data-state]'), eEl = e.target.closest('[data-edge]');
        const s = nEl ? this.fa.states.find(x => x.id === nEl.dataset.state) : null;
        const edge = eEl ? eEl.dataset.edge.split('\u0000') : null;
        svg.focus();
        // own double-press detection: render() replaces the pressed node, so the browser never fires click/dblclick
        const now = performance.now(), last = this.lastDown;
        this.lastDown = { t: now, x: p.x, y: p.y };
        if (this.mode === 'select' && last && now - last.t < 400 && Math.hypot(p.x - last.x, p.y - last.y) < 8) {
          this.lastDown = null;
          if (s) { if (this.fa.kind === 'acceptor') { this.snapshot(); s.accept = !s.accept; this.changed(); } }
          else if (!edge) this.addState(p);
          return;
        }
        if (this.mode === 'delete') { if (s) this.deleteSel({ type: 'state', id: s.id }); else if (edge) this.deleteSel({ type: 'edge', from: edge[0], to: edge[1] }); return; }
        if (this.mode === 'edge' && s) {
          this.drag = { kind: 'edge', from: s.id };
          this.temp = el('line', { x1: s.x, y1: s.y, x2: p.x, y2: p.y, class: 'temp-edge', 'marker-end': 'url(#arrow-sel)' });
          svg.appendChild(this.temp); svg.setPointerCapture(e.pointerId); return;
        }
        if (this.mode === 'state' && !s && !edge) { this.addState(p); return; }
        if (s) { this.sel = { type: 'state', id: s.id }; this.drag = { kind: 'move', id: s.id, dx: s.x - p.x, dy: s.y - p.y, moved: false }; svg.setPointerCapture(e.pointerId); this.render(); return; }
        if (edge) { this.sel = { type: 'edge', from: edge[0], to: edge[1] }; this.render(); return; }
        this.sel = null; this.render();
        if (this.mode === 'select') this.pz.start(e); // drag on empty space pans
      });
      svg.addEventListener('pointermove', e => {
        if (!this.drag) return;
        const p = this.pt(e);
        if (this.drag.kind === 'move') {
          if (!this.drag.moved) { this.snapshot(); this.drag.moved = true; }
          const s = this.fa.states.find(x => x.id === this.drag.id);
          s.x = Math.round(p.x + this.drag.dx); s.y = Math.round(p.y + this.drag.dy);
          this.render();
        } else if (this.temp) { this.temp.setAttribute('x2', p.x); this.temp.setAttribute('y2', p.y); }
      });
      svg.addEventListener('pointerup', e => {
        const d = this.drag; this.drag = null;
        if (!d) return;
        if (d.kind === 'move') { if (d.moved) this.onChange(this.fa); return; }
        this.temp?.remove(); this.temp = null;
        const target = this.stateAt(this.pt(e));
        if (!target) { this.render(); return; }
        this.snapshot();
        const used = new Set(this.fa.trans.filter(t => t.from === d.from).map(t => t.sym));
        const sym = (FA.alpha(this.fa).concat(['0', '1', 'a', 'b'])).find(a => !used.has(a)) || 'a';
        const exists = this.fa.trans.some(t => t.from === d.from && t.to === target.id);
        if (!exists) this.fa.trans.push(this.fa.kind === 'mealy' ? { from: d.from, to: target.id, sym, out: '0' } : { from: d.from, to: target.id, sym });
        this.sel = { type: 'edge', from: d.from, to: target.id };
        this.changed();
        this.insp.querySelector('input[name=label]')?.select();
      });
      svg.addEventListener('keydown', e => {
        if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); return; }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.deleteSel(); return; }
        const m = MODES.find(x => x.key === e.key.toLowerCase());
        if (m && !e.ctrlKey && !e.metaKey) this.setMode(m.id);
        if (e.key === 'Escape') { this.sel = null; this.render(); }
      });
    }
    renderInspector() {
      const fa = this.fa, sel = this.sel, esc = FA.esc;
      if (!sel) {
        const c = FA.classify(fa);
        this.insp.innerHTML = `<h4>Machine</h4><p class="muted">${fa.states.length} states, ${fa.trans.length} transitions.</p>${fa.kind === 'acceptor' ? `<p>Type: <b>${esc(c.type)}</b></p>${c.issues.length ? `<ul class="issues">${c.issues.slice(0, 5).map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}` : `<p>Type: <b>${fa.kind === 'moore' ? 'Moore' : 'Mealy'} machine</b></p>`}<p class="muted small">Select a state or arrow to edit it.</p>`;
        return;
      }
      if (sel.type === 'state') {
        const s = fa.states.find(x => x.id === sel.id);
        if (!s) { this.sel = null; return this.renderInspector(); }
        this.insp.innerHTML = `<h4>State</h4>
          <label>Name <input name="name" value="${esc(s.id)}" spellcheck="false"></label>
          ${fa.kind === 'acceptor' ? `<label class="chk"><input type="checkbox" name="accept" ${s.accept ? 'checked' : ''}> Final (accepting)</label>` : ''}
          ${fa.kind === 'moore' ? `<label>Output λ(${esc(s.id)}) <input name="out" value="${esc(s.out ?? '')}" spellcheck="false"></label>` : ''}
          <label class="chk"><input type="checkbox" name="start" ${fa.start === s.id ? 'checked' : ''} ${fa.start === s.id ? 'disabled' : ''}> Start state</label>
          <button type="button" class="danger" data-del>Delete state</button>`;
        const name = this.insp.querySelector('[name=name]');
        name.addEventListener('change', () => {
          const v = name.value.trim();
          if (!v || fa.states.some(x => x.id === v && x !== s)) { name.value = s.id; alert(v ? `A state named "${v}" already exists.` : 'Name cannot be empty.'); return; }
          this.snapshot();
          fa.trans.forEach(t => { if (t.from === s.id) t.from = v; if (t.to === s.id) t.to = v; });
          if (fa.start === s.id) fa.start = v;
          s.id = v; this.sel.id = v; this.changed();
        });
        this.insp.querySelector('[name=accept]')?.addEventListener('change', e => { this.snapshot(); s.accept = e.target.checked; this.changed(); });
        this.insp.querySelector('[name=out]')?.addEventListener('change', e => { this.snapshot(); s.out = e.target.value.trim(); this.changed(); });
        this.insp.querySelector('[name=start]').addEventListener('change', () => { this.snapshot(); fa.start = s.id; this.changed(); });
        this.insp.querySelector('[data-del]').addEventListener('click', () => this.deleteSel());
      } else {
        const ts = fa.trans.filter(t => t.from === sel.from && t.to === sel.to);
        if (!ts.length) { this.sel = null; return this.renderInspector(); }
        const mealy = fa.kind === 'mealy';
        this.insp.innerHTML = `<h4>Transition ${esc(sel.from)} → ${esc(sel.to)}</h4>
          <label>${mealy ? 'Symbol/output pairs' : 'Symbols'} <input name="label" value="${esc(edgeLabel(fa, ts))}" spellcheck="false"></label>
          <p class="muted small">${mealy ? 'Comma-separated, e.g. <code>0/a, 1/b</code>' : 'Comma-separated, e.g. <code>0, 1</code>. Use ε (or "eps") for an empty move.'}</p>
          <div class="row"><button type="button" data-eps>Insert ε</button><button type="button" class="danger" data-del>Delete</button></div>`;
        const inp = this.insp.querySelector('[name=label]');
        const apply = () => {
          const parts = inp.value.split(',').map(x => x.trim()).filter(Boolean);
          if (!parts.length) { this.deleteSel(); return; }
          this.snapshot();
          fa.trans = fa.trans.filter(t => !(t.from === sel.from && t.to === sel.to));
          for (const p of parts) {
            const [sym, out] = p.split('/').map(x => x.trim());
            fa.trans.push(mealy ? { from: sel.from, to: sel.to, sym: FA.normSym(sym), out: out ?? '' } : { from: sel.from, to: sel.to, sym: FA.normSym(sym) });
          }
          this.changed();
        };
        inp.addEventListener('change', apply);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { inp.blur(); } });
        this.insp.querySelector('[data-eps]').addEventListener('click', () => { inp.value = inp.value ? inp.value + ', ε' : 'ε'; apply(); });
        this.insp.querySelector('[data-del]').addEventListener('click', () => this.deleteSel());
      }
    }
  }

  window.Draw = { drawFA, diagram, fitView, panZoom, Editor, edgeKey };
})();
