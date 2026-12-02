/* ============================================================
   AI Final Exam — Study Hub · visual.js
   Visual guide index, concept map, and the step-by-step trace player
   (graph stage for BFS/DFS/UCS/A*, tree stage for minimax/alpha-beta).
   Depends on App (app.js), Traces (traces.js), L10N (i18n.js).
   ============================================================ */
(function () {
  'use strict';

  const App = window.App;
  const Traces = window.Traces;
  const L10N = window.L10N || { t: (k) => k, pick: (o) => (typeof o === 'string' ? o : (o && o.en) || '') };
  const Visual = (window.Visual = {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const view = () => document.getElementById('view');
  const T = (k, p) => L10N.t(k, p);
  const P = (o) => L10N.pick(o);
  const esc = (s) => App.esc(s);
  const inline = (s) => App.inline(s);
  const fmt = (n) => (typeof n === 'number' ? App.fmtNum(n) : String(n));
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  const METHOD_LABEL = { bfs: 'BFS', dfs: 'DFS', ucs: 'UCS', astar: 'A*', minimax: 'Minimax', alphabeta: 'Alpha–Beta', rules: 'Rules', bayes: 'Bayes', 'expected-utility': 'Expected utility', classification: 'Classification', regression: 'Regression', 'logistic-regression': 'Logistic regression', 'q-learning': 'Q-learning', 'minimax-alpha-beta': 'Minimax / α–β' };
  const METHOD_CLASS = { bfs: 'm-bfs', dfs: 'm-dfs', ucs: 'm-ucs', astar: 'm-astar', minimax: 'm-minimax', alphabeta: 'm-alphabeta' };

  Visual.index = [];
  Visual.concepts = null;
  Visual.cache = new Map();
  Visual._timer = null;
  Visual._cleanup = null;

  Visual.setData = function (data) {
    Visual.index = (data && data.index) || [];
    Visual.concepts = (data && data.concepts) || null;
  };

  Visual.cleanup = function () {
    if (Visual._timer) { clearInterval(Visual._timer); Visual._timer = null; }
    if (Visual._cleanup) { Visual._cleanup(); Visual._cleanup = null; }
  };

  const entryById = (id) => Visual.index.find((e) => e.id === id);
  Visual.tracesForModule = (mid) => Visual.index.filter((e) => e.module === mid);
  Visual.hasForModule = (mid) => Visual.tracesForModule(mid).length > 0;
  Visual.traceForQuestion = function (qid) {
    return Visual.index.find((e) => (e.questionIds || []).includes(qid)) || null;
  };
  Visual.traceButtonHtml = function (qid) {
    const tr = Visual.traceForQuestion(qid);
    if (!tr) return '';
    return `<a class="btn sm trace-btn" href="#/visual/${esc(tr.id)}">${App.icon('target')} ${esc(T('quiz.trace'))}</a>`;
  };

  /* ---------------------------------------------------------- small pieces */
  function methodChip(method) {
    return `<span class="chip method-chip ${METHOD_CLASS[method] || ''}">${esc(METHOD_LABEL[method] || method)}</span>`;
  }

  function moduleName(mid) {
    const mod = App.data.modulesById.get(mid);
    if (!mod) return mid;
    const tx = App.moduleText ? App.moduleText(mod) : null;
    return tx ? tx.shortTitle : mod.data.shortTitle;
  }

  function paperChips(papers) {
    return (papers || []).map((p) => `<span class="chip">${esc(p)}</span>`).join('');
  }

  function traceCardHtml(entry) {
    return `<a class="trace-card" href="#/visual/${esc(entry.id)}">
      <div class="row between wrap"><div class="row" style="gap:6px">${methodChip(entry.method)}<span class="chip">${esc(moduleName(entry.module))}</span></div>
      <span class="trace-card-go">${esc(T('visual.open'))} →</span></div>
      <h3>${esc(P(entry.title))}</h3>
      <p class="small muted">${esc(P(entry.subtitle))}</p>
      <div class="row wrap tiny" style="gap:6px">${paperChips(entry.papers)}</div>
    </a>`;
  }

  function conceptCardHtml(card) {
    const bullets = (card.bullets && (card.bullets[L10N.lang] || card.bullets.en)) || [];
    const traces = (card.traces || []).map((id) => entryById(id)).filter(Boolean);
    return `<article class="concept-card">
      <div class="concept-head">${methodChip((card.methods || [])[0] || 'ucs')}<span class="small muted">${esc((card.papers || []).join(' · '))}</span></div>
      <h3>${esc(P(card.title))}</h3>
      <p class="small">${inline(P(card.summary))}</p>
      ${card.formula ? `<div class="formula small">${inline(card.formula)}</div>` : ''}
      <ul class="small">${bullets.map((b) => `<li>${inline(b)}</li>`).join('')}</ul>
      ${card.compare ? `<p class="tiny compare">${inline(P(card.compare))}</p>` : ''}
      ${traces.length ? `<div class="row wrap tiny">${traces.map((tr) => `<a class="chip accent" href="#/visual/${esc(tr.id)}">${esc(P(tr.title))}</a>`).join('')}</div>` : ''}
    </article>`;
  }

  function comparisonHtml() {
    const mc = Visual.concepts && Visual.concepts.methodComparison;
    if (!mc) return '';
    const head = mc.head[L10N.lang] || mc.head.en;
    return `<div class="card pad">
      <div class="tbl-wrap"><table class="tbl compare-table">
        <thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${mc.rows.map((r) => `<tr>${(r.cells[L10N.lang] || r.cells.en).map((c, i) => `<td${i === 0 ? ' class="mrow"' : ''}>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>
      ${mc.note ? `<p class="small muted" style="margin:10px 0 0">${inline(P(mc.note))}</p>` : ''}
    </div>`;
  }

  function glossaryHtml() {
    const g = (Visual.concepts && Visual.concepts.glossary) || [];
    if (!g.length) return '';
    return `<div class="glossary-grid">${g.map((x) => `<div class="glossary-item"><div class="gk">${esc(P(x.term))}</div><div class="small muted">${inline(P(x.definition))}</div></div>`).join('')}</div>`;
  }

  function relatedConcepts(traceId, moduleId) {
    const cards = (Visual.concepts && Visual.concepts.cards) || [];
    const matched = cards.filter((c) => (c.traces || []).includes(traceId) || ((c.modules || []).includes(moduleId) && traceId === null));
    return matched;
  }

  /* ---------------------------------------------------------- index page */
  Visual.renderIndex = function () {
    Visual.cleanup();
    const search = Visual.index.filter((e) => e.kind === 'search');
    const trees = Visual.index.filter((e) => e.kind === 'tree');
    const concepts = (Visual.concepts && Visual.concepts.cards) || [];
    document.title = T('visual.title') + ' · AI Final Exam';
    view().innerHTML = `
      ${App.pageHeader ? '' : ''}
      <div class="stack" style="margin-bottom:18px">
        <h1 style="margin:0">${esc(T('visual.title'))}</h1>
        <p class="muted" style="margin:0">${esc(T('visual.subtitle'))}</p>
        ${L10N.lang === 'es' ? `<p class="callout note small" style="margin:10px 0 0">${esc(T('visual.langNote'))}</p>` : ''}
      </div>
      <div class="row wrap" style="margin-bottom:8px">
        <a class="chip accent" href="#/visual-compare">${esc(T('visual.sectionCompare'))}</a>
        <a class="chip" href="#/visual-glossary">${esc(T('visual.sectionGlossary'))}</a>
        <a class="chip" href="#/learn">${esc(T('nav.learn'))}</a>
      </div>

      <div class="section-title"><h2>${esc(T('visual.sectionSearch'))}</h2></div>
      <div class="trace-grid">${search.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionTree'))}</h2></div>
      <div class="trace-grid">${trees.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title" id="visual-compare"><h2>${esc(T('visual.sectionCompare'))}</h2></div>
      ${comparisonHtml()}

      <div class="section-title"><h2>${esc(T('visual.sectionConcepts'))}</h2></div>
      <div class="concept-grid">${concepts.map(conceptCardHtml).join('')}</div>

      <div class="section-title" id="visual-glossary"><h2>${esc(T('visual.sectionGlossary'))}</h2></div>
      ${glossaryHtml()}
      <div class="row" style="margin-top:16px">
        <a class="btn" href="#/learn">${esc(T('nav.learn'))}</a>
        <a class="btn" href="#/practice">${esc(T('nav.practice'))}</a>
      </div>
    `;
    return true;
  };

  /* ---------------------------------------------------------- module tab */
  Visual.moduleTabHtml = function (mid) {
    const traces = Visual.tracesForModule(mid);
    const cards = relatedConcepts(null, mid);
    if (!traces.length && !cards.length) {
      return `<div class="card pad"><p class="small muted" style="margin:0">${esc(T('visual.noTraces'))}</p></div>`;
    }
    return `
      ${traces.length ? `<div class="card pad" style="margin-bottom:14px"><h3 style="margin:0 0 4px">${esc(T('visual.tracesFor'))}</h3>
        <p class="small muted" style="margin:0 0 10px">${esc(T('visual.subtitle'))}</p>
        <div class="trace-list">${traces.map((e) => `<a class="trace-row" href="#/visual/${esc(e.id)}">
          ${methodChip(e.method)}<span class="grow"><strong>${esc(P(e.title))}</strong><span class="tiny muted"> · ${esc(P(e.subtitle))}</span></span><span class="chip accent">${esc(T('visual.watch'))} →</span>
        </a>`).join('')}</div></div>` : ''}
      ${cards.length ? `<div class="section-title" style="margin-top:6px"><h2>${esc(T('visual.sectionConcepts'))}</h2></div>
        <div class="concept-grid">${cards.map(conceptCardHtml).join('')}</div>` : ''}`;
  };

  /* ---------------------------------------------------------- player */
  function getJson(url) {
    return fetch(url, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(r.status + ' ' + r.statusText + ' · ' + url);
      return r.json();
    });
  }

  Visual.renderTracePage = async function (id) {
    Visual.cleanup();
    const entry = entryById(id);
    if (!entry) {
      view().innerHTML = `<div class="card pad center stack"><h2>${esc(T('visual.notFound'))}</h2><a class="btn primary" href="#/visual">${esc(T('visual.title'))}</a></div>`;
      document.title = T('visual.title') + ' · AI Final Exam';
      return true;
    }
    document.title = P(entry.title) + ' · AI Final Exam';
    view().innerHTML = `<div class="loading"><div class="spinner"></div><p>${esc(T('common.step'))}…</p></div>`;
    let scn = Visual.cache.get(id);
    try {
      if (!scn) { scn = await getJson(entry.file); Visual.cache.set(id, scn); }
    } catch (e) {
      view().innerHTML = `<div class="card pad stack"><h2>${esc(T('visual.title'))}</h2><p class="muted">${esc(e.message)}</p><a class="btn primary" href="#/visual">←</a></div>`;
      return true;
    }
    let built;
    try { built = Traces.build(scn); } catch (e) {
      view().innerHTML = `<div class="card pad"><h2>${esc(P(entry.title))}</h2><p class="muted">${esc(e.message)}</p></div>`;
      return true;
    }
    renderPlayer(entry, scn, built);
    return true;
  };

  function renderPlayer(entry, scn, built) {
    const steps = built.steps;
    const answer = built.answer;
    const cards = relatedConcepts(entry.id, entry.module);
    const relatedQs = (entry.questionIds || []).map((qid) => App.data.qById.get(qid)).filter(Boolean);
    const method = scn.method;

    view().innerHTML = `
      <div class="crumbs"><a href="#/visual">${esc(T('visual.title'))}</a> ${App.icon('arrow', 'ic')} <span>${esc(P(entry.title))}</span></div>
      <div class="visual-head stack">
        <div class="row wrap">${methodChip(method)}<span class="chip">${esc(moduleName(entry.module))}</span>${paperChips(entry.papers)}</div>
        <h1 style="margin:0">${esc(P(entry.title))}</h1>
        <p class="muted" style="margin:0">${esc(P(entry.subtitle))}</p>
        ${scn.kind === 'tree' && scn.goal ? `<p class="small"><strong>${esc(T('visual.methodObjective'))}:</strong> ${inline(P(scn.goal))}</p>` : ''}
        ${scn.kind !== 'tree' && scn.question ? `<p class="small"><strong>${esc(T('visual.methodObjective'))}:</strong> ${inline(P(scn.question))}</p>` : ''}
      </div>

      <div class="player">
        <div class="stage-wrap"><div class="player-stage card" id="trace-stage"></div>${scn.kind === 'search' ? `<button class="btn sm stage-zoom-btn" id="tr-zoom">${esc(T('visual.zoom'))}</button>` : ''}</div>
        <div class="player-side">
          <div class="player-card">
            <div class="player-controls">
              <button class="btn sm" id="tr-prev" aria-label="${esc(T('visual.prevStep'))}">←</button>
              <button class="btn sm primary" id="tr-play">${esc(T('common.play'))}</button>
              <button class="btn sm" id="tr-next" aria-label="${esc(T('visual.nextStep'))}">→</button>
              <button class="btn sm" id="tr-restart" aria-label="${esc(T('common.restart'))}">⟲</button>
              <span class="trace-counter" id="tr-counter"></span>
            </div>
            <input type="range" id="tr-range" min="0" max="${steps.length - 1}" value="0" class="trace-range" aria-label="${esc(T('common.step'))}">
            <div class="trace-progress" id="tr-progress"></div>
          </div>
          <div class="player-card" id="tr-narration"></div>
          <div class="player-card" id="tr-calc"></div>
          <div class="player-card" id="tr-state"></div>
          <div class="player-card answer-card" id="tr-answer"></div>
        </div>
      </div>

      <div class="section-title"><h2>${esc(T('visual.relatedConcepts'))}</h2></div>
      <div class="concept-grid">${cards.map(conceptCardHtml).join('')}</div>
      ${relatedQs.length ? `<div class="section-title"><h2>${esc(T('visual.relatedQuestions'))}</h2></div>
        <div class="card pad stack">${relatedQs.map((q) => `<div class="trace-question">
          <div class="row wrap" style="gap:6px"><span class="chip accent">${esc(q.source || '')}</span><span class="chip">${q.marks} ${q.marks === 1 ? esc(T('common.marksOne')) : esc(T('common.marks'))}</span><span class="tiny muted">${esc(q.topic)}</span></div>
          <p class="small" style="margin:6px 0 0">${inline(q.prompt.length > 220 ? q.prompt.slice(0, 220) + '…' : q.prompt)}</p>
          <a class="btn sm" href="#/solve/${esc(q.id)}">${esc(T('quiz.check'))} →</a>
        </div>`).join('')}</div>` : ''}
      ${(scn.assumptions || []).length ? `<div class="section-title"><h2>${esc(T('visual.assumptions'))}</h2></div>
        <div class="card pad"><ul class="small" style="margin:0;padding-left:20px">${scn.assumptions.map((a) => `<li>${inline(P(a))}</li>`).join('')}</ul></div>` : ''}
    `;

    let i = 0;
    const stageEl = $('#trace-stage');
    const narEl = $('#tr-narration');
    const calcEl = $('#tr-calc');
    const stateEl = $('#tr-state');
    const ansEl = $('#tr-answer');
    const counterEl = $('#tr-counter');
    const progEl = $('#tr-progress');
    const rangeEl = $('#tr-range');
    const playBtn = $('#tr-play');
    const zoomBtn = $('#tr-zoom');
    if (zoomBtn) zoomBtn.addEventListener('click', () => {
      const stage = document.querySelector('.player-stage');
      stage.classList.toggle('zoomed');
      zoomBtn.textContent = stage.classList.contains('zoomed') ? T('visual.zoomOut') : T('visual.zoom');
    });

    const stop = () => {
      if (Visual._timer) { clearInterval(Visual._timer); Visual._timer = null; }
      playBtn.textContent = T('common.play');
    };
    const setStep = (n) => {
      i = Math.max(0, Math.min(steps.length - 1, n));
      renderStep();
    };
    const renderStep = () => {
      const step = steps[i];
      stageEl.innerHTML = scn.kind === 'tree' ? treeSvg(scn, step, built, i) : graphSvg(scn, step, built, entry);
      narEl.innerHTML = narrationHtml(step, steps, i);
      calcEl.innerHTML = calcHtml(step);
      stateEl.innerHTML = stateHtml(scn, step, built);
      ansEl.innerHTML = answerHtml(scn, steps, i, built);
      counterEl.textContent = T('common.step') + ' ' + (i + 1) + ' / ' + steps.length;
      progEl.innerHTML = steps.map((s, k) => `<button class="trace-dot${s.phase === 'routes' || s.phase === 'frontier' ? ' pre' : ''}${k === i ? ' current' : ''}${k < i ? ' seen' : ''}" data-jump="${k}" title="${esc(T('common.step'))} ${k + 1}" aria-label="${esc(T('common.step'))} ${k + 1}"></button>`).join('');
      rangeEl.value = String(i);
      $$('[data-jump]', progEl).forEach((b) => b.addEventListener('click', () => { stop(); setStep(Number(b.dataset.jump)); }));
    };
    const advance = () => { if (i >= steps.length - 1) { stop(); return; } setStep(i + 1); };
    $('#tr-prev').addEventListener('click', () => { stop(); setStep(i - 1); });
    $('#tr-next').addEventListener('click', () => { stop(); advance(); });
    $('#tr-restart').addEventListener('click', () => { stop(); setStep(0); });
    rangeEl.addEventListener('input', () => { stop(); setStep(Number(rangeEl.value)); });
    playBtn.addEventListener('click', () => {
      if (Visual._timer) { stop(); return; }
      playBtn.textContent = T('common.pause');
      Visual._timer = setInterval(() => {
        if (i >= steps.length - 1) { stop(); return; }
        advance();
      }, 1400);
    });
    Visual._cleanup = stop;
    renderStep();
  }

  /* ---------------------------------------------------------- player panels */
  function narrationHtml(step, steps, i) {
    const phase = (step.phase === 'routes' || step.phase === 'frontier') ? 'exam' : 'run';
    const phaseChip = phase === 'exam'
      ? `<span class="chip warn">${esc(T('visual.phaseExam'))}</span>`
      : (step.phase === 'run' && (steps[i - 1] && (steps[i - 1].phase === 'routes' || steps[i - 1].phase === 'frontier')) ? `<span class="chip accent">${esc(T('visual.phaseRun'))}</span>` : '');
    return `<div class="row between wrap" style="margin-bottom:8px"><span class="step-number">${esc(T('common.step'))} ${i + 1}</span>${phaseChip}<span class="tiny muted">${esc(T('visual.stepOf', { i: i + 1, n: steps.length }))}</span></div>
      <p class="narration">${inline(T(step.narrationKey, step.params || {}))}</p>
      ${step.choiceI18n ? `<p class="small muted" style="margin:6px 0 0">${esc(T('visual.choice'))}: <strong>${esc(P(step.choiceI18n))}</strong></p>` : ''}
      ${step.tieIds && step.tieIds.length ? `<p class="tiny muted" style="margin:6px 0 0">${esc(T('trace.tie', { list: step.tieIds.join(', '), n: step.node }))}</p>` : ''}`;
  }

  function calcHtml(step) {
    const rows = step.calc || [];
    if (!rows.length) return `<div class="tiny muted">—</div>`;
    return `<div class="calc-list">${rows.map((r) => `<div class="calc-row">
      <span class="cl">${esc(r.labelKey ? T(r.labelKey) : r.label)}</span>
      <span class="ce">${inline(r.expr)}</span>
      <span class="cv">${r.value !== undefined ? '= ' + esc(fmt(r.value)) : ''}</span>
    </div>`).join('')}</div>`;
  }

  function stateHtml(scn, step, built) {
    const st = step.state || {};
    if (scn.kind === 'tree') {
      const vals = st.values || {};
      const nodes = Object.keys(vals);
      const pruned = st.pruned || [];
      const parts = [];
      if (st.alpha !== null && st.alpha !== undefined) parts.push(`<span class="chip">α = ${esc(fmt(st.alpha))}</span>`);
      if (st.beta !== null && st.beta !== undefined) parts.push(`<span class="chip">β = ${esc(fmt(st.beta))}</span>`);
      parts.push(`<span class="chip">${esc(T('common.step'))} ${step.i + 1}</span>`);
      if (pruned.length) parts.push(`<span class="chip danger">${esc(T('visual.prunedCount', { n: pruned.length }))}</span>`);
      return `<div class="row wrap" style="margin-bottom:8px">${parts.join('')}</div>
        <div class="row wrap tiny">${nodes.map((id) => {
          const label = shortLabel(nodesById(scn)[id]);
          return `<span class="chip">${esc(label)} = <b>${esc(fmt(vals[id]))}</b></span>`;
        }).join('')}</div>`;
    }
    if (step.phase === 'routes') {
      const rows = (scn.routes || []).map((r) => {
        const total = r.costs.reduce((a, b) => a + b, 0);
        const active = step.route === r.id;
        return `<tr class="${active ? 'active-row' : ''}"><td><b>${esc(r.id)}</b></td><td>${esc(r.nodes.join('–'))}</td><td>${esc(r.costs.join(' + '))}</td><td><b>${total}</b></td></tr>`;
      }).join('');
      return `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr><th>${esc(T('visual.route'))}</th><th>${esc(T('visual.path'))}</th><th>${esc(T('visual.cost'))}</th><th>${esc(T('visual.result'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    if (step.phase === 'frontier') {
      const items = step.frontierExercise || [];
      return `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr><th>${esc(T('visual.node'))}</th><th>g</th><th>h</th><th>f = g + h</th></tr></thead><tbody>${items.map((e) => {
        const active = step.node === e.node;
        return `<tr class="${active ? 'active-row' : ''}"><td><b>${esc(e.node)}</b></td><td>${esc(fmt(e.g))}</td><td>${esc(fmt(e.h))}</td><td><b>${esc(fmt(e.f))}</b></td></tr>`;
      }).join('')}</tbody></table></div>`;
    }
    const frontier = st.frontier || [];
    const visited = st.visited || [];
    const method = built && built.steps && built.steps[0] ? (scn.method) : scn.method;
    const nodeH = T('visual.node');
    const cols = method === 'astar'
      ? [nodeH, 'g', 'h', 'f']
      : method === 'ucs' ? [nodeH, 'g'] : [nodeH, 'depth'];
    const rows = frontier.map((e) => `<tr class="${st.current === e.id ? 'active-row' : ''}"><td><b>${esc(e.id)}</b></td>${method === 'astar' ? `<td>${esc(fmt(e.g))}</td><td>${esc(fmt(e.h))}</td><td><b>${esc(fmt(e.f))}</b></td>` : method === 'ucs' ? `<td><b>${esc(fmt(e.g))}</b></td>` : `<td>${esc(fmt(e.depth))}</td>`}</tr>`).join('');
    const visitedChips = visited.length ? visited.map((v) => `<span class="chip${st.current === v ? ' accent' : ''}">${esc(v)}</span>`).join('') : `<span class="tiny muted">${esc(T('visual.noFrontier'))}</span>`;
    return `<div class="row between" style="margin-bottom:6px"><strong class="small">${esc(T('visual.frontier'))}</strong><span class="tiny muted">${frontier.length}</span></div>
      ${frontier.length ? `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="tiny muted">${esc(T('visual.noFrontier'))}</p>`}
      <div class="row between" style="margin:10px 0 6px"><strong class="small">${esc(T('visual.visited'))}</strong><span class="tiny muted">${visited.length}</span></div>
      <div class="row wrap tiny">${visitedChips}</div>`;
  }

  function answerHtml(scn, steps, i, built) {
    const lines = [];
    const idx = (kind) => steps.findIndex((s) => s.kind === kind);
    const routePick = idx('routePick');
    if (routePick >= 0 && i >= routePick) {
      const s = steps[routePick];
      lines.push({ k: T('visual.partExam'), v: `${s.route} · ${s.total}` });
    }
    const frontPick = idx('frontierPick');
    if (frontPick >= 0 && i >= frontPick) {
      const s = steps[frontPick];
      lines.push({ k: T('visual.partExam'), v: `A*: ${s.node} (f = ${s.f})` });
    }
    const goal = idx('goal');
    if (goal >= 0 && i >= goal && built.answer) {
      const a = built.answer;
      const costLine = a.method === 'bfs' ? T('visual.edgesShort', { n: a.edges }) : T('visual.costShort', { v: fmt(a.cost) });
      lines.push({ k: T('visual.partRun'), v: `${(a.path || []).join('–')} · ${costLine}` });
    }
    const treeDone = idx('treeDone');
    if (treeDone >= 0 && i >= treeDone && built.answer) {
      lines.push({ k: T('visual.result'), v: T('visual.rootValue', { v: fmt(built.answer.value) }) });
      if (built.answer.choice) lines.push({ k: T('visual.choice'), v: P(built.answer.choice) });
      if (built.answer.pruned) lines.push({ k: 'α–β', v: T('visual.prunedCount', { n: built.answer.pruned }) });
    }
    if (!lines.length) {
      return `<div class="tiny muted">${esc(T('visual.examAnswer'))}: — </div>`;
    }
    return `<div class="tiny muted" style="margin-bottom:6px">${esc(T('visual.examAnswer'))}</div>
      <div class="answer-lines">${lines.map((l) => `<div class="answer-line"><span>${esc(l.k)}</span><b>${esc(l.v)}</b></div>`).join('')}</div>`;
  }

  /* ---------------------------------------------------------- graph stage */
  function graphSvg(scn, step, built, entry) {
    const nodes = scn.graph.nodes;
    const edges = scn.graph.edges;
    const st = step.state || {};
    const values = st.values || {};
    const visited = new Set(st.visited || []);
    const frontier = new Set((st.frontier || []).map((e) => e.id));
    const current = st.current;
    const goalPath = st.goalPath || [];
    const routeNodes = (step.highlight && step.highlight.routeNodes) || [];
    const routeEdges = new Set(((step.highlight && step.highlight.routeEdges) || []).map((x) => [x[0], x[1]].sort().join('|')));
    const activeEdges = new Set(((step.highlight && step.highlight.edges) || []).map((x) => [x[0], x[1]].sort().join('|')));
    const pathEdges = new Set();
    for (let k = 0; k < goalPath.length - 1; k++) pathEdges.add([goalPath[k], goalPath[k + 1]].sort().join('|'));
    const routeSet = new Set(routeNodes);
    const emphasized = new Set((step.highlight && step.highlight.nodes) || []);
    const method = scn.method;
    const h = scn.heuristic || {};

    const edgeSvg = edges.map((e) => {
      const a = nodes.find((n) => n.id === e.a), b = nodes.find((n) => n.id === e.b);
      if (!a || !b) return '';
      const key = [e.a, e.b].sort().join('|');
      let cls = 'edge';
      if (activeEdges.has(key)) cls += ' edge-active';
      if (pathEdges.has(key)) cls += ' edge-path';
      else if (routeEdges.has(key)) cls += ' edge-route';
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      return `<g class="edge-group">${''}
        <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${cls}"/>
        <rect x="${mx - 13}" y="${my - 12}" width="26" height="20" rx="6" class="edge-cost-bg"/>
        <text x="${mx}" y="${my + 3}" class="edge-cost">${e.cost}</text>
      </g>`;
    }).join('');

    const nodeSvg = nodes.map((n) => {
      const known = values[n.id];
      const inFrontier = frontier.has(n.id);
      let cls = 'node';
      if (n.id === scn.start) cls += ' node-start';
      if (n.id === scn.goal) cls += ' node-goal';
      if (visited.has(n.id)) cls += ' node-visited';
      if (inFrontier && !visited.has(n.id)) cls += ' node-frontier';
      if (n.id === current) cls += ' node-current';
      if (goalPath.includes(n.id)) cls += ' node-path';
      if (routeSet.has(n.id)) cls += ' node-route';
      if (emphasized.has(n.id)) cls += ' node-emph';
      const badges = [];
      if (known) {
        if (method === 'astar') badges.push(`g=${fmt(known.g)}`, `f=${fmt(known.f)}`);
        else if (method === 'ucs') badges.push(`g=${fmt(known.g)}`);
        else badges.push(`depth=${fmt(st.depth ? st.depth[n.id] : known.g)}`);
      }
      const tag = n.id === scn.start ? T('visual.startNode') : n.id === scn.goal ? T('visual.goalNode') : '';
      return `<g class="node-group" transform="translate(${n.x},${n.y})">
        <circle r="27" class="${cls}"/>
        <text class="node-label" y="6">${esc(n.id)}</text>
        ${tag ? `<text class="node-tag" y="-36">${esc(tag)}</text>` : ''}
        ${badges.map((b, k) => `<text class="node-badge" y="${42 + k * 16}">${esc(b)}</text>`).join('')}
      </g>`;
    }).join('');

    return `<svg class="trace-svg graph-stage" viewBox="0 0 1000 640" role="img" aria-label="${esc(P(entry.title))}">
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 10 5 0 10z"/></marker></defs>
      <g class="edges">${edgeSvg}</g><g class="nodes">${nodeSvg}</g>
    </svg>`;
  }

  /* ---------------------------------------------------------- tree stage */
  function treeLayout(scn) {
    const nodes = {};
    const leaves = [];
    function walk(n, id, depth, parent) {
      const node = { id, depth, parent, label: n.label || null, value: n.value, children: [], leaf: n.value !== undefined };
      nodes[id] = node;
      if (node.leaf) { leaves.push(id); return node; }
      n.children.forEach((c, k) => {
        const cid = id + '.' + k;
        node.children.push(cid);
        walk(c, cid, depth + 1, id);
      });
      return node;
    }
    walk(scn.tree, 'root', 0, null);
    const maxDepth = Math.max(...Object.values(nodes).map((n) => n.depth));
    const width = 700, margin = 90, top = 90;
    const gap = maxDepth ? 355 / maxDepth : 0;
    leaves.forEach((id, k) => {
      nodes[id].x = leaves.length === 1 ? width / 2 : margin + (k * (width - 2 * margin)) / (leaves.length - 1);
      nodes[id].y = top + nodes[id].depth * gap;
    });
    function position(id) {
      const node = nodes[id];
      if (node.x === undefined) {
        node.children.forEach(position);
        node.x = sum(node.children.map((c) => nodes[c].x)) / node.children.length;
        node.y = top + node.depth * gap;
      }
      return node.x;
    }
    position('root');
    return { nodes, maxDepth };
  }

  function shortLabel(node) {
    if (!node || !node.label) return '';
    const l = P(node.label).replace(/\s*\((MIN|MAX)\)\s*$/i, '').trim();
    return l || P(node.label);
  }

  function wrapText(text, maxChars = 20, lines = 3) {
    const words = String(text || '').split(/\s+/);
    const out = [];
    let cur = '';
    words.forEach((w) => {
      if ((cur + ' ' + w).trim().length > maxChars) { if (cur) out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) out.push(cur);
    if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, Math.max(1, maxChars - 1)) + '…'; }
    return out;
  }

  function nodesById(scn) {
    const map = {};
    const walk = (n, id) => {
      map[id] = n;
      (n.children || []).forEach((c, k) => walk(c, id + '.' + k));
    };
    walk(scn.tree, 'root');
    return map;
  }

  function treeSvg(scn, step, built, i) {
    const { nodes } = treeLayout(scn);
    const st = step.state || {};
    const vals = st.values || {};
    const current = st.current;
    const pruned = new Set(st.pruned || []);
    const raw = nodesById(scn);
    const radius = (n) => (n.leaf ? 34 : 42);
    const edgeSvg = Object.values(nodes).filter((n) => n.parent).map((n) => {
      const p = nodes[n.parent];
      const active = current === n.id || current === n.parent;
      const isPruned = pruned.has(n.id);
      return `<line x1="${p.x}" y1="${p.y + radius(p)}" x2="${n.x}" y2="${n.y - radius(n)}" class="tedge${active ? ' tedge-active' : ''}${isPruned ? ' tedge-pruned' : ''}"/>`;
    }).join('');
    const nodeSvg = Object.values(nodes).map((n) => {
      const label = n.leaf ? shortLabel(raw[n.id]) : shortLabel(raw[n.id]);
      const lines = label ? wrapText(label, n.leaf ? 16 : 24, 2) : [];
      const isCurrent = current === n.id;
      const isPruned = pruned.has(n.id);
      const value = vals[n.id];
      let cls = 'tnode';
      if (n.id === 'root') cls += ' tnode-root';
      if (n.leaf) cls += ' tnode-leaf';
      if (isCurrent) cls += ' tnode-current';
      if (isPruned) cls += ' tnode-pruned';
      const valText = value !== undefined ? (n.leaf ? fmt(value) : `= ${fmt(value)}`) : (n.leaf ? fmt(n.value) : '?');
      const role = n.depth % 2 === 0 ? 'MAX' : 'MIN';
      const labelY = n.id === 'root' ? -(radius(n) + 14 + 24 * Math.max(0, lines.length - 1)) : (n.leaf ? 58 : 68);
      return `<g transform="translate(${n.x},${n.y})" class="tnode-group ${cls}">
        <circle r="${radius(n)}" class="${cls}"/>
        <text class="tvalue" y="${n.leaf ? 9 : -3}">${esc(valText)}</text>
        ${!n.leaf ? `<text class="trole" y="20">${role}</text>` : ''}
        ${lines.length ? `<text class="tlabel" y="${labelY}">${lines.map((l, k) => `<tspan x="0" dy="${k === 0 ? 0 : 24}">${esc(l)}</tspan>`).join('')}</text>` : ''}
      </g>`;
    }).join('');
    const ab = (st.alpha !== null && st.alpha !== undefined) ? `<div class="tree-ab">α = ${esc(fmt(st.alpha))} · β = ${esc(fmt(st.beta))}</div>` : '';
    return `<div class="tree-wrap">${ab}<svg class="trace-svg tree-stage" viewBox="0 0 700 600" role="img" aria-label="decision tree">
      <g class="tedges">${edgeSvg}</g><g class="tnodes">${nodeSvg}</g>
    </svg></div>`;
  }

  /* ---------------------------------------------------------- solve route */
  Visual.renderSolve = function (qid) {
    const q = App.data.qById.get(qid);
    if (!q) return false;
    Visual.cleanup();
    const tr = Visual.traceForQuestion(qid);
    const back = tr ? '#/visual/' + tr.id : '#/visual';
    if (window.Quiz) {
      window.Quiz.startPractice({ questions: [q], title: q.topic, backHash: back, mode: 'practice', sessionLabel: App.typeLabel(q.type) });
    }
    return true;
  };
})();
