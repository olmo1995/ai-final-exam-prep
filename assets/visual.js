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

  const METHOD_LABEL = { bfs: 'BFS', dfs: 'DFS', ucs: 'UCS', astar: 'A*', minimax: 'Minimax', alphabeta: 'Alpha–Beta', rules: 'Rules', planning: 'Planning', prob: 'Bayes + EU', bayes: 'Bayes', logistic: 'Logistic', qlearn: 'Q-learning', code: 'Python', rules: 'Rules', 'expected-utility': 'Expected utility', classification: 'Classification', regression: 'Regression', 'logistic-regression': 'Logistic regression', 'q-learning': 'Q-learning', 'minimax-alpha-beta': 'Minimax / α–β' };
  const METHOD_CLASS = { bfs: 'm-bfs', dfs: 'm-dfs', ucs: 'm-ucs', astar: 'm-astar', minimax: 'm-minimax', alphabeta: 'm-alphabeta', rules: 'm-rules', planning: 'm-planning', prob: 'm-prob', logistic: 'm-logistic', qlearn: 'm-qlearn', code: 'm-code' };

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
  Visual.tracesForModule = (mid) => Visual.index.filter((e) => e.module === mid || (e.alsoModules || []).includes(mid));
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
      ${(L10N.lang === 'es' && card.formulaEs) || card.formula ? `<div class="formula small">${inline(L10N.lang === 'es' && card.formulaEs ? card.formulaEs : card.formula)}</div>` : ''}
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
    const probs = Visual.index.filter((e) => e.kind === 'prob');
    const learning = Visual.index.filter((e) => e.kind === 'logistic' || e.kind === 'qlearn');
    const codes = Visual.index.filter((e) => e.kind === 'code');
    const knowledge = Visual.index.filter((e) => e.kind === 'rules' || e.kind === 'planning');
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
        <a class="chip accent" href="#/compare">${esc(T('visual.openCompare'))}</a>
        <a class="chip" href="#/visual-glossary">${esc(T('visual.sectionGlossary'))}</a>
        <a class="chip" href="#/learn">${esc(T('nav.learn'))}</a>
      </div>

      <div class="section-title"><h2>${esc(T('visual.sectionSearch'))}</h2></div>
      <div class="trace-grid">${search.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionTree'))}</h2></div>
      <div class="trace-grid">${trees.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionProb'))}</h2></div>
      <div class="trace-grid">${probs.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionLearning'))}</h2></div>
      <div class="trace-grid">${learning.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionCode'))}</h2></div>
      <div class="trace-grid">${codes.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

      <div class="section-title"><h2>${esc(T('visual.sectionRules'))}</h2></div>
      <div class="trace-grid">${knowledge.map(traceCardHtml).join('') || `<p class="small muted">${esc(T('visual.noTraces'))}</p>`}</div>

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
    const method = scn.method || scn.kind;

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
              ${scn.kind === 'search' ? `<button class="btn sm" id="tr-predict" title="${esc(T('visual.predictHint'))}">${esc(T('visual.predict'))}</button>` : ''}
              <span class="chip accent" id="tr-predict-score" hidden></span>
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
      ${scn.conclusion ? `<div class="section-title"><h2>${esc(T('visual.decision'))}</h2></div>
        <div class="card pad"><p class="small" style="margin:0">${inline(P(scn.conclusion))}</p></div>` : ''}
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
      stageEl.innerHTML = stageHtml(scn, step, built, i, entry);
      narEl.innerHTML = narrationHtml(step, steps, i);
      calcEl.innerHTML = calcHtml(step);
      stateEl.innerHTML = stateHtml(scn, step, built);
      ansEl.innerHTML = answerHtml(scn, steps, i, built);
      counterEl.textContent = T('common.step') + ' ' + (i + 1) + ' / ' + steps.length;
      progEl.innerHTML = steps.map((s, k) => `<button class="trace-dot${s.phase === 'routes' || s.phase === 'frontier' ? ' pre' : ''}${k === i ? ' current' : ''}${k < i ? ' seen' : ''}" data-jump="${k}" title="${esc(T('common.step'))} ${k + 1}" aria-label="${esc(T('common.step'))} ${k + 1}"></button>`).join('');
      rangeEl.value = String(i);
      $$('[data-jump]', progEl).forEach((b) => b.addEventListener('click', () => { stop(); setStep(Number(b.dataset.jump)); }));
      maybePrediction();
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
    let predictOn = false;
    const predictScore = { c: 0, t: 0 };
    const predicted = new Set();
    const predictBtn = $('#tr-predict');
    const predictScoreEl = $('#tr-predict-score');
    function updatePredictScore() {
      if (!predictScoreEl) return;
      predictScoreEl.textContent = T('visual.predictScore', { c: predictScore.c, t: predictScore.t });
      predictScoreEl.hidden = predictScore.t === 0;
    }
    function maybePrediction() {
      if (!predictOn || !predictBtn) return;
      const step = steps[i];
      const next = steps[i + 1];
      if (!step || !next || next.kind !== 'pop' || predicted.has(i)) return;
      const frontier = (step.state && step.state.frontier ? step.state.frontier : []).map((e) => e.id).filter(Boolean);
      if (frontier.length < 2) return;
      const correct = next.node;
      const shown = frontier.map((_, k) => frontier[(k + i + 1) % frontier.length]);
      const box = document.createElement('div');
      box.className = 'predict-card';
      box.innerHTML = '<div class="predict-q">' + esc(T('visual.predictPrompt')) + '</div><div class="row wrap">' +
        shown.map((id) => '<button class="btn sm" data-pred="' + esc(id) + '">' + esc(id) + '</button>').join('') +
        '</div><div class="predict-feedback" id="pred-fb"></div>';
      narEl.appendChild(box);
      if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
      $$('[data-pred]', box).forEach((btn) => btn.addEventListener('click', () => {
        if (predicted.has(i)) return;
        predicted.add(i);
        predictScore.t++;
        const ok = btn.dataset.pred === correct;
        if (ok) predictScore.c++;
        updatePredictScore();
        $$('[data-pred]', box).forEach((x) => {
          x.disabled = true;
          if (x.dataset.pred === correct) x.classList.add('success');
          else if (x === btn) x.classList.add('danger');
        });
        const fb = document.getElementById('pred-fb');
        if (fb) {
          fb.textContent = ok ? T('visual.predictCorrect', { n: correct }) : T('visual.predictWrong', { n: correct });
          fb.className = 'predict-feedback ' + (ok ? 'ok' : 'bad');
        }
        setTimeout(() => { if (steps[i] === step) { stop(); setStep(i + 1); } }, 1200);
      }));
    }
    if (predictBtn) predictBtn.addEventListener('click', () => {
      predictOn = !predictOn;
      predictBtn.classList.toggle('success', predictOn);
      predictBtn.textContent = predictOn ? T('visual.predictOn') : T('visual.predict');
      renderStep();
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
      <p class="narration">${inline(step.narration ? P(step.narration) : T(step.narrationKey, locParams(step.params)))}</p>
      ${step.choiceI18n ? `<p class="small muted" style="margin:6px 0 0">${esc(T('visual.choice'))}: <strong>${esc(P(step.choiceI18n))}</strong></p>` : ''}
      ${step.tieIds && step.tieIds.length ? `<p class="tiny muted" style="margin:6px 0 0">${esc(T('trace.tie', { list: step.tieIds.join(', '), n: step.node }))}</p>` : ''}`;
  }

  function calcHtml(step) {
    const rows = step.calc || [];
    if (!rows.length) return `<div class="tiny muted">—</div>`;
    return `<div class="calc-list">${rows.map((r) => `<div class="calc-row">
      <span class="cl">${esc(r.labelKey ? T(r.labelKey, locParams(r.labelParams)) : r.label)}</span>
      <span class="ce">${inline(r.expr)}</span>
      <span class="cv">${r.value !== undefined ? '= ' + esc(fmt(r.value)) : ''}</span>
    </div>`).join('')}</div>`;
  }

  function stateHtml(scn, step, built) {
    if (scn.kind === 'rules') return rulesStateHtml(scn, step);
    if (scn.kind === 'planning') return planningStateHtml(scn, step);
    if (scn.kind === 'prob') return probStateHtml(scn, step);
    if (scn.kind === 'logistic') return logisticStateHtml(scn, step);
    if (scn.kind === 'qlearn') return qlearnStateHtml(scn, step);
    if (scn.kind === 'code') return codeStateHtml(scn, step);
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
    const box = (lines) => lines && lines.length
      ? `<div class="tiny muted" style="margin-bottom:6px">${esc(T('visual.examAnswer'))}</div><div class="answer-lines">${lines.map((l) => `<div class="answer-line"><span>${esc(l.k)}</span><b>${esc(l.v)}</b></div>`).join('')}</div>`
      : `<div class="tiny muted">${esc(T('visual.examAnswer'))}: —</div>`;
    if (scn.kind === 'rules') return box(rulesAnswer(scn, built, i, steps));
    if (scn.kind === 'planning') return box(planningAnswer(scn, built, i, steps));
    if (scn.kind === 'prob') return box(probAnswer(scn, built, i, steps));
    if (scn.kind === 'logistic') return box(logisticAnswer(scn, built, i, steps));
    if (scn.kind === 'qlearn') return box(qlearnAnswer(scn, built, i, steps));
    if (scn.kind === 'code') return box(codeAnswer(scn, built, i, steps));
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

  /* ---------------------------------------------------------- phase 2 stages */
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const pyFmt = (v) => (typeof v === 'number' && Number.isInteger(v) ? v.toFixed(1) : fmt(v));
  const R = (x) => (typeof x === 'number' ? Math.round(x * 10000) / 10000 : x);

  function locParams(params) {
    if (!params || typeof params !== 'object') return {};
    const out = {};
    Object.keys(params).forEach((k) => {
      const v = params[k];
      out[k] = Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? P(x) : x)).join(', ') : (v && typeof v === 'object' ? P(v) : v);
    });
    return out;
  }

  function stageHtml(scn, step, built, i, entry) {
    if (scn.kind === 'rules') return rulesStage(scn, step);
    if (scn.kind === 'planning') return planningStage(scn, step);
    if (scn.kind === 'prob') return probStage(scn, step);
    if (scn.kind === 'logistic') return logisticStage(scn, step);
    if (scn.kind === 'qlearn') return qlearnStage(scn, step);
    if (scn.kind === 'code') return codeStage(scn, step);
    if (scn.kind === 'tree') return treeSvg(scn, step, built, i);
    return graphSvg(scn, step, built, entry);
  }

  function pctWidth(v) { return Math.max(0, Math.min(100, Math.round((Number(v) || 0) * 100))); }

  function bar(label, value, cls) {
    return `<div class="pbar-row"><span class="pbar-label">${esc(label)}</span>
      <span class="pbar"><i class="${cls || ''}" style="width:${pctWidth(value)}%"></i></span>
      <span class="pbar-val">${esc(fmt(value))}</span></div>`;
  }

  function probStage(scn, step) {
    const st = step.state || {};
    const active = step.kind || '';
    const H = P(scn.hypothesis), E = P(scn.evidence);
    const card = (isActive, title, inner) => `<div class="prob-card${isActive ? ' active' : ''}">
      <div class="prob-card-title">${esc(title)}</div>${inner}</div>`;
    const belief = `${bar(T('visual.prior') + ': P(' + H + ')', scn.prior)}
      ${st.posterior != null ? bar(T('visual.posterior') + ': P(' + H + ' | ' + E + ')', st.posterior, 'accent') : ''}`;
    const beliefActive = active === 'probPrior';
    const evActive = /probLikelihood|probJoint|probEvidence|probPosterior/.test(active);
    const evidence = `${bar('P(' + E + ' | ' + H + ')', scn.likelihoodGivenHyp)}
      ${bar('P(' + E + ' | not ' + H + ')', scn.likelihoodGivenNotHyp)}
      ${st.j1 != null ? bar('P(' + E + ' & ' + H + ')', st.j1) : ''}
      ${st.j2 != null ? bar('P(' + E + ' & not ' + H + ')', st.j2) : ''}
      ${st.evidence != null ? bar('P(' + E + ')', st.evidence, 'warn') : ''}`;
    const eu = scn.actions.map((a) => {
      const v = st.eus && st.eus[a.id] != null ? st.eus[a.id] : null;
      const best = st.best === a.id;
      return `<div class="eu-row${best ? ' best' : ''}"><span class="eu-name">${esc(P(a.label))}</span>
        <span class="pbar"><i style="width:${v == null ? 0 : Math.max(2, Math.min(100, Math.round((v / 10) * 100)))}%"></i></span>
        <span class="eu-val">${v == null ? '—' : esc(fmt(v))}</span></div>`;
    }).join('');
    return `<div class="prob-stage">
      ${card(beliefActive, T('visual.prior') + ' → ' + T('visual.posterior'), belief)}
      ${card(evActive, T('visual.likelihood') + ' / ' + T('visual.evidence'), evidence)}
      <div class="prob-card${/probEU|probChoice|probDone/.test(active) ? ' active' : ''}">
        <div class="prob-card-title">${esc(T('visual.expectedUtility'))}</div>${eu}
        ${st.best ? `<div class="prob-best">${esc(T('visual.bestAction'))}: <b>${esc(P((scn.actions.find((a) => a.id === st.best) || {}).label))}</b></div>` : ''}
      </div>
    </div>`;
  }

  function probStateHtml(scn, step) {
    const st = step.state || {};
    const H = P(scn.hypothesis), E = P(scn.evidence);
    const rows = [
      ['P(' + H + ')', scn.prior],
      ['P(' + E + ' | ' + H + ')', scn.likelihoodGivenHyp],
      ['P(' + E + ' | not ' + H + ')', scn.likelihoodGivenNotHyp],
      ['P(' + E + ' and ' + H + ')', st.j1],
      ['P(' + E + ' and not ' + H + ')', st.j2],
      ['P(' + E + ')', st.evidence],
      ['P(' + H + ' | ' + E + ')', st.posterior],
    ].map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${v == null ? '—' : esc(fmt(v))}</b></td></tr>`).join('');
    return `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr><th>${esc(T('visual.parameters'))}</th><th>${esc(T('visual.result'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function probAnswer(scn, built, i, steps) {
    const idx = steps.findIndex((s) => s.kind === 'probChoice');
    if (idx < 0 || i < idx || !built.answer) return null;
    const a = built.answer;
    return [
      { k: T('visual.posterior'), v: 'P(' + P(scn.hypothesis) + ' | ' + P(scn.evidence) + ') = ' + fmt(a.posterior) },
      { k: T('visual.bestAction'), v: P(a.bestLabel) + ' · ' + fmt(a.eus[a.best]) },
    ];
  }

  function logisticStage(scn, step) {
    const st = step.state || {};
    const d = scn.params;
    const W = 700, Hh = 360, x0 = 46, x1 = 664, y0 = 316, y1 = 40;
    const mapX = (z) => x0 + ((Math.max(-6, Math.min(6, z)) + 6) / 12) * (x1 - x0);
    const mapY = (p) => y0 + (Math.max(0, Math.min(1, p)) * (y1 - y0));
    let path = '';
    for (let k = 0; k <= 60; k++) {
      const z = -6 + (k * 12) / 60;
      path += (k === 0 ? 'M' : 'L') + R(mapX(z)) + ',' + R(mapY(sig(z)));
    }
    const z = st.z != null ? st.z : d.w * d.x + d.b;
    const p = st.p != null ? st.p : (d.pApprox != null ? d.pApprox : sig(z));
    const nz = st.nz, np = st.np;
    const point = (zz, pp, cls, showLabel) => `<circle cx="${R(mapX(zz))}" cy="${R(mapY(pp))}" r="9" class="sig-point ${cls}"/>
      ${showLabel ? `<text x="${R(mapX(zz))}" y="${R(mapY(pp)) - 16}" class="sig-point-label">${esc('z=' + fmt(zz) + '  p=' + fmt(pp))}</text>` : ''}`;
    const axes = `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" class="sig-axis"/>
      <line x1="${mapX(0)}" y1="${y1}" x2="${mapX(0)}" y2="${y0}" class="sig-axis"/>
      <text x="${x0 - 8}" y="${y0 + 4}" class="sig-tick">-6</text>
      <text x="${mapX(0)}" y="${y0 + 22}" class="sig-tick">0</text>
      <text x="${x1 - 6}" y="${y0 + 4}" class="sig-tick">6</text>
      <text x="${mapX(0) - 10}" y="${y1 + 8}" class="sig-tick">1</text>
      <text x="${mapX(0) - 10}" y="${y0 - 4}" class="sig-tick">0</text>
      <text x="${x1 - 6}" y="${y1 - 12}" class="sig-label" text-anchor="end">p = sigmoid(z)</text>`;
    return `<div class="logistic-stage">
      <svg class="trace-svg sigmoid-svg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="sigmoid curve">
        ${axes}
        <path d="${path}" class="sig-curve"/>
        ${st.wn != null ? point(st.z, st.p, 'old', false) : point(z, p, 'current', true)}
        ${st.wn != null && nz != null ? point(nz, np, 'new', true) : ''}
      </svg>
      <div class="row wrap" style="justify-content:center;gap:8px">
        <span class="chip">w = ${esc(fmt(st.wn != null ? st.wn : d.w))}</span>
        <span class="chip">b = ${esc(fmt(st.bn != null ? st.bn : d.b))}</span>
        <span class="chip accent">p = ${esc(fmt(st.p != null ? st.p : p))}</span>
        ${st.np != null ? `<span class="chip success">p new = ${esc(fmt(st.np))}</span>` : ''}
      </div>
    </div>`;
  }

  function logisticStateHtml(scn, step) {
    const st = step.state || {};
    const d = scn.params;
    const rows = [
      ['w', d.w], ['b', d.b], ['z', st.z], ['p', st.p], ['dz', st.dz], ['dw', st.dw], ['db', st.db],
      ['w new', st.wn], ['b new', st.bn], ['new z', st.nz], ['new p', st.np],
    ].map(([k, v]) => `<tr${v == null ? ' class="muted-row"' : ''}><td>${esc(k)}</td><td><b>${v == null ? '—' : esc(fmt(v))}</b></td></tr>`).join('');
    return `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr><th>${esc(T('visual.parameters'))}</th><th>${esc(T('visual.result'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function logisticAnswer(scn, built, i, steps) {
    const idx = steps.findIndex((s) => s.kind === 'logDone');
    if (idx < 0 || i < idx || !built.answer) return null;
    const a = built.answer;
    return [
      { k: T('calc.wNew') + ', ' + T('calc.bNew'), v: fmt(a.w) + ', ' + fmt(a.b) },
      { k: T('visual.prediction'), v: T('visual.newProbability', { v: fmt(a.newP) }) },
      { k: T('visual.decision'), v: a.direction === 'down' ? 'p ↓' : 'p ↑' },
    ];
  }

  function qlearnStage(scn, step) {
    const st = step.state || {};
    const d = scn.params;
    const active = step.kind || '';
    const cell = (title, value, cls) => `<div class="q-cell ${cls || ''}"><div class="q-cell-title">${esc(title)}</div><div class="q-cell-val">${esc(fmt(value))}</div></div>`;
    const target = st.target != null ? st.target : d.r + d.gamma * d.nextBest;
    const qn = st.qn != null ? st.qn : null;
    const td = `<div class="td-row">
      <div class="td-label">${esc(T('visual.currentState'))} · Q(s, a)</div>
      <div class="td-bar"><i style="width:${Math.max(4, Math.min(100, Math.round(((st.Q || 0) / Math.max(1, target)) * 100)))}%"></i></div>
      <div class="td-val">${esc(fmt(st.Q))}</div></div>
      <div class="td-row"><div class="td-label">${esc(T('visual.target'))}</div>
      <div class="td-bar target"><i style="width:${Math.max(4, Math.min(100, Math.round((target / Math.max(1, target)) * 100)))}%"></i></div>
      <div class="td-val">${esc(fmt(target))}</div></div>
      ${qn != null ? `<div class="td-row"><div class="td-label">${esc(T('visual.update'))} → Q(s, a)</div><div class="td-bar done"><i style="width:${Math.max(4, Math.min(100, Math.round((qn / Math.max(1, target)) * 100)))}%"></i></div><div class="td-val"><b>${esc(fmt(qn))}</b></div></div>` : ''}`;
    return `<div class="q-stage">
      <div class="q-grid">
        ${cell('Q(s, a) · ' + T('visual.currentState'), st.Q, active.indexOf('q') === 0 ? 'active' : '')}
        ${cell('max Q · ' + T('visual.nextState'), d.nextBest, '')}
        ${cell('r', d.r, '')}
        ${cell('γ', d.gamma, '')}
        ${cell('α', d.alpha, '')}
        ${cell(T('visual.target'), target, st.target != null ? 'warn' : '')}
      </div>
      ${td}
    </div>`;
  }

  function qlearnStateHtml(scn, step) {
    const st = step.state || {};
    const rows = [
      ['Q(s, a)', st.Q], ['r', scn.params.r], ['γ', scn.params.gamma], ['next best', scn.params.nextBest],
      ['α', scn.params.alpha], [T('visual.target'), st.target], [T('visual.tdError'), st.err], ['Q new', st.qn],
    ].map(([k, v]) => `<tr${v == null ? ' class="muted-row"' : ''}><td>${esc(k)}</td><td><b>${v == null ? '—' : esc(fmt(v))}</b></td></tr>`).join('');
    return `<div class="tbl-wrap"><table class="tbl tbl-tight"><thead><tr><th>${esc(T('visual.parameters'))}</th><th>${esc(T('visual.result'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function qlearnAnswer(scn, built, i, steps) {
    const idx = steps.findIndex((s) => s.kind === 'qDone');
    if (idx < 0 || i < idx || !built.answer) return null;
    const a = built.answer;
    return [
      { k: T('visual.target'), v: pyFmt(a.target) },
      { k: 'Q(s, a)', v: fmt(a.Q) },
      { k: T('visual.decision'), v: a.direction === 'up' ? 'Q ↑' : 'Q ↓' },
    ];
  }

  function codeStage(scn, step) {
    const lines = String(scn.code || '').split('\n');
    const current = step.line;
    const code = lines.map((ln, idx) => `<div class="ct-line${current === idx + 1 ? ' current' : ''}">
      <span class="ct-ln">${idx + 1}</span><span class="ct-code">${esc(ln) || '&nbsp;'}</span></div>`).join('');
    const output = (step.output || []).length
      ? step.output.map((l) => `<div class="ct-out-line">${esc(l)}</div>`).join('')
      : `<div class="ct-out-empty">…</div>`;
    return `<div class="code-stage">
      <div class="ct-code-wrap">${code}</div>
      <div class="ct-out"><div class="ct-out-title">${esc(T('visual.output'))}</div>${output}</div>
    </div>`;
  }

  function codeStateHtml(scn, step) {
    const vars = step.vars || {};
    const keys = Object.keys(vars);
    if (!keys.length) return `<p class="tiny muted">${esc(T('visual.variables'))}: —</p>`;
    return `<div class="kv">${keys.map((k) => `<div class="kv-row"><b>${esc(k)}</b><span class="mono small">${esc(vars[k])}</span></div>`).join('')}</div>`;
  }

  function codeAnswer(scn, built, i, steps) {
    const last = steps.length - 1;
    if (i < last || !built.answer) return null;
    const lines = [{ k: T('visual.output'), v: (built.answer.output || []).join(' | ') }];
    if (built.answer.explanation) lines.push({ k: T('quiz.why'), v: P(built.answer.explanation) });
    return lines;
  }


  /* ---------------------------------------------------------- phase 3 stages */
  function factChips(scn, known, opts) {
    const knownSet = new Set(known || []);
    return (scn.facts || []).map((f) => {
      const on = knownSet.has(f.id);
      const cls = on ? 'chip success' : 'chip';
      return `<span class="${cls}" title="${esc(f.id)}">${on ? '✓ ' : '· '}${esc(P(f.label))}</span>`;
    }).join('');
  }

  function rulesStage(scn, step) {
    const st = step.state || {};
    const known = new Set(st.known || []);
    const fired = new Set(st.fired || []);
    const activeRule = step.rule;
    const rulesHtml = (scn.rules || []).map((rl) => {
      const conds = (rl.if || []).map((fid) => {
        const fact = (scn.facts || []).find((f) => f.id === fid) || { id: fid, label: fid };
        const ok = known.has(fid);
        return `<span class="cond ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${esc(P(fact.label))}</span>`;
      }).join(' ');
      const isFired = fired.has(rl.id);
      const isActive = activeRule === rl.id;
      return `<div class="rule-card${isFired ? ' fired' : ''}${isActive ? ' active' : ''}">
        <div class="rule-line">${esc(P(rl.label))}${isFired ? `<span class="chip success">${esc(T('visual.fired'))}</span>` : ''}</div>
        <div class="rule-conds">${conds}${rl.action ? `<span class="cond act">→ ${esc(P(rl.action))}</span>` : ''}</div>
      </div>`;
    }).join('');
    return `<div class="rules-stage">
      <div class="rules-block"><div class="rules-title">${esc(T('visual.knownFacts'))}</div><div class="row wrap">${factChips(scn, st.known)}</div></div>
      <div class="rules-block"><div class="rules-title">${esc(T('visual.rules'))}</div>${rulesHtml}</div>
      <div class="rules-block"><div class="rules-title">${esc(T('visual.inferredActions'))}</div>
        <div class="row wrap">${(st.actions || []).length ? st.actions.map((a) => `<span class="chip accent">${esc(P(a))}</span>`).join('') : `<span class="tiny muted">—</span>`}</div></div>
    </div>`;
  }

  function rulesStateHtml(scn, step) {
    const st = step.state || {};
    const firedRules = (scn.rules || []).filter((r) => (st.fired || []).includes(r.id));
    return `<div class="kv">
      <div class="kv-row"><b>${esc(T('visual.knownFacts'))}</b><span class="row wrap">${factChips(scn, st.known)}</span></div>
      <div class="kv-row"><b>${esc(T('visual.firedRules'))}</b><span>${firedRules.length ? firedRules.map((r) => esc(P(r.label))).join(' · ') : '—'}</span></div>
      <div class="kv-row"><b>${esc(T('visual.inferredActions'))}</b><span>${(st.actions || []).map((a) => esc(P(a))).join(' · ') || '—'}</span></div>
    </div>`;
  }

  function rulesAnswer(scn, built, i, steps) {
    const idx = steps.findIndex((s) => s.kind === 'rulesDone');
    if (idx < 0 || i < idx || !built.answer) return null;
    const firedRules = (scn.rules || []).filter((r) => built.answer.fired.includes(r.id));
    return [
      { k: T('visual.firedRules'), v: firedRules.map((r) => P(r.label)).join(' · ') || '—' },
      { k: T('visual.inferredActions'), v: (built.answer.actions || []).map((a) => P(a)).join(' · ') || '—' },
    ];
  }

  function planningStage(scn, step) {
    const st = step.state || {};
    const known = new Set(st.facts || []);
    const done = new Set(st.done || []);
    const active = step.action;
    const actionsHtml = (scn.plan || []).map((aid, idx2) => {
      const a = (scn.actions || []).find((x) => x.id === aid) || { id: aid, label: aid, pre: [] };
      const isDone = done.has(aid);
      const pre = (a.pre || []).map((fid) => {
        const fact = (scn.facts || []).find((f) => f.id === fid) || { id: fid, label: fid };
        const ok = isDone || known.has(fid);
        return `<span class="cond ${ok ? 'ok' : 'no'}" title="${isDone ? esc(T('visual.checkedBefore')) : ''}">${ok ? '✓' : '✗'} ${esc(P(fact.label))}</span>`;
      }).join(' ');
      const isActive = active === aid;
      return `<div class="rule-card${isDone ? ' fired' : ''}${isActive ? ' active' : ''}">
        <div class="rule-line"><span class="plan-step">${idx2 + 1}</span> ${esc(P(a.label))}${isDone ? `<span class="chip success">${esc(T('common.done'))}</span>` : ''}</div>
        <div class="rule-conds">${pre}</div>
      </div>`;
    }).join('');
    const goal = (scn.goal || []).map((fid) => {
      const fact = (scn.facts || []).find((f) => f.id === fid) || { id: fid, label: fid };
      const ok = known.has(fid);
      return `<span class="cond ${ok ? 'ok' : 'no'}">${ok ? '✓' : '·'} ${esc(P(fact.label))}</span>`;
    }).join(' ');
    return `<div class="rules-stage">
      <div class="rules-block"><div class="rules-title">${esc(T('visual.currentState'))}</div><div class="row wrap">${factChips(scn, st.facts)}</div></div>
      <div class="rules-block"><div class="rules-title">${esc(T('visual.plan'))}</div>${actionsHtml}</div>
      <div class="rules-block"><div class="rules-title">${esc(T('visual.goal'))}</div><div class="row wrap">${goal}</div></div>
    </div>`;
  }

  function planningStateHtml(scn, step) {
    const st = step.state || {};
    const a = step.action ? (scn.actions || []).find((x) => x.id === step.action) : null;
    return `<div class="kv">
      <div class="kv-row"><b>${esc(T('visual.currentState'))}</b><span class="row wrap">${factChips(scn, st.facts)}</span></div>
      <div class="kv-row"><b>${a ? T('visual.currentAction') : T('common.done')}</b><span>${a ? esc(P(a.label)) : '—'}</span></div>
      <div class="kv-row"><b>${esc(T('visual.plan'))}</b><span>${(st.done || []).length} / ${(scn.plan || []).length}</span></div>
    </div>`;
  }

  function planningAnswer(scn, built, i, steps) {
    const idx = steps.findIndex((s) => s.kind === 'planDone');
    if (idx < 0 || i < idx || !built.answer) return null;
    return [
      { k: T('visual.plan'), v: (built.answer.plan || []).map((a) => P(a)).join(' → ') },
      { k: T('visual.goal'), v: built.answer.goalMet ? '✓' : '✗' },
    ];
  }

  /* ---------------------------------------------------------- phase 3: comparison arena */
  async function buildCompareData() {
    const getTrace = async (id) => {
      const entry = entryById(id);
      if (!entry) return null;
      let scn = Visual.cache.get(id);
      if (!scn) { scn = await getJson(entry.file); Visual.cache.set(id, scn); }
      return scn;
    };
    const out = { search: [], tree: null };
    const scn = await getTrace('search-astar-demo');
    if (scn) {
      ['bfs', 'dfs', 'ucs', 'astar'].forEach((m) => {
        const clone = JSON.parse(JSON.stringify(scn));
        clone.method = m;
        try {
          const built = Traces.build(clone);
          const expandOrder = built.steps.filter((s) => s.kind === 'pop').map((s) => s.node);
          out.search.push({ method: m, answer: built.answer, expanded: built.answer.expanded, order: expandOrder, steps: built.steps.length });
        } catch (e) { /* skip */ }
      });
    }
    const unr = await getTrace('search-bfs-demo');
    if (unr) {
      out.unweighted = [];
      ['bfs', 'dfs'].forEach((m) => {
        const clone = JSON.parse(JSON.stringify(unr));
        clone.method = m;
        try {
          const built = Traces.build(clone);
          out.unweighted.push({ method: m, answer: built.answer, expanded: built.answer.expanded, order: built.steps.filter((s) => s.kind === 'pop').map((s) => s.node) });
        } catch (e) { /* skip */ }
      });
    }
    const treeScn = await getTrace('tree-alphabeta-demo');
    if (treeScn) {
      const mm = JSON.parse(JSON.stringify(treeScn)); mm.method = 'minimax';
      const ab = JSON.parse(JSON.stringify(treeScn)); ab.method = 'alphabeta';
      try {
        const a = Traces.build(mm), b = Traces.build(ab);
        const leafCount = (b) => b.steps.filter((s) => s.kind === 'treeLeaf').length;
        const nodeCount = (b) => new Set(b.steps.filter((s) => s.kind === 'treeLeaf').map((s) => s.node)).size + new Set(b.steps.filter((s) => s.kind === 'treeBackup').map((s) => s.node)).size;
        out.tree = { minimax: a.answer, alphabeta: b.answer, leavesMinimax: leafCount(a), leavesAlphabeta: leafCount(b), nodesMinimax: nodeCount(a), nodesAlphabeta: nodeCount(b) };
      } catch (e) { out.tree = null; }
    }
    return out;
  }

  Visual.renderCompare = async function () {
    Visual.cleanup();
    document.title = T('visual.compareTitle') + ' · AI Final Exam';
    view().innerHTML = `<div class="loading"><div class="spinner"></div><p>${esc(T('visual.compareTitle'))}…</p></div>`;
    const data = await buildCompareData();
    const searchRows = data.search.map((r) => {
      const optimal = r.method === 'ucs' || r.method === 'astar' ? '✓' : '✗';
      return `<tr>
        <td class="mrow">${esc(METHOD_LABEL[r.method] || r.method)}</td>
        <td>${r.order.map((n) => `<span class="chip">${esc(n)}</span>`).join(' ')}</td>
        <td class="mono">${esc((r.answer.path || []).join('–'))}</td>
        <td class="mono">${esc(fmt(r.answer.cost))}</td>
        <td class="mono">${esc(fmt(r.answer.edges))}</td>
        <td class="mono">${r.expanded}</td>
        <td>${optimal}</td>
      </tr>`;
    }).join('');
    const tree = data.tree;
    view().innerHTML = `
      <div class="crumbs"><a href="#/visual">${esc(T('visual.title'))}</a> ${App.icon('arrow', 'ic')} <span>${esc(T('visual.compareTitle'))}</span></div>
      <div class="stack" style="margin-bottom:16px">
        <h1 style="margin:0">${esc(T('visual.compareTitle'))}</h1>
        <p class="muted" style="margin:0">${esc(T('visual.compareSubtitle'))}</p>
      </div>
      <div class="section-title"><h2>${esc(T('visual.compareSearch'))}</h2></div>
      <div class="card pad">
        <p class="small muted">${esc(T('visual.compareSearchNote'))}</p>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>${esc(T('visual.method'))}</th><th>${esc(T('visual.expansionOrder'))}</th><th>${esc(T('visual.pathFound'))}</th><th>${esc(T('visual.cost'))}</th><th>${esc(T('visual.edges'))}</th><th>${esc(T('visual.nodesExpanded'))}</th><th>${esc(T('visual.optimal'))}</th></tr></thead>
          <tbody>${searchRows}</tbody>
        </table></div>
        <div class="row wrap" style="margin-top:10px">
          <a class="chip accent" href="#/visual/search-ucs-demo">${esc(T('visual.open'))} UCS</a>
          <a class="chip accent" href="#/visual/search-astar-demo">${esc(T('visual.open'))} A*</a>
          <a class="chip" href="#/visual/search-bfs-demo">${esc(T('visual.open'))} BFS/DFS</a>
        </div>
      </div>
      ${data.unweighted && data.unweighted.length ? `<div class="section-title"><h2>${esc(T('visual.compareUnweighted'))}</h2></div>
      <div class="card pad">
        <p class="small muted">${esc(T('visual.compareUnweightedNote'))}</p>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>${esc(T('visual.method'))}</th><th>${esc(T('visual.expansionOrder'))}</th><th>${esc(T('visual.pathFound'))}</th><th>${esc(T('visual.edges'))}</th><th>${esc(T('visual.nodesExpanded'))}</th><th>${esc(T('visual.optimal'))}</th></tr></thead>
          <tbody>${data.unweighted.map((r) => `<tr><td class="mrow">${esc(METHOD_LABEL[r.method])}</td><td>${r.order.map((n) => `<span class="chip">${esc(n)}</span>`).join(' ')}</td><td class="mono">${esc((r.answer.path || []).join('–'))}</td><td class="mono">${esc(fmt(r.answer.edges))}</td><td class="mono">${r.expanded}</td><td>${r.method === 'bfs' ? '✓' : '✗'}</td></tr>`).join('')}</tbody>
        </table></div>
        <div class="row" style="margin-top:10px"><a class="chip accent" href="#/visual/search-bfs-demo">${esc(T('visual.open'))} BFS</a><a class="chip accent" href="#/visual/search-dfs-demo">${esc(T('visual.open'))} DFS</a></div>
      </div>` : ''}
      ${tree ? `<div class="section-title"><h2>${esc(T('visual.compareTree'))}</h2></div>
      <div class="card pad">
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>${esc(T('visual.method'))}</th><th>${esc(T('visual.rootValueHeader'))}</th><th>${esc(T('visual.prunedLeaves'))}</th><th>${esc(T('visual.leavesEvaluated'))}</th><th>${esc(T('visual.nodesVisited'))}</th></tr></thead>
          <tbody>
            <tr><td class="mrow">Minimax</td><td class="mono">${esc(fmt(tree.minimax.value))}</td><td class="mono">0</td><td class="mono">${tree.leavesMinimax}</td><td class="mono">${tree.nodesMinimax}</td></tr>
            <tr><td class="mrow">Alpha–Beta</td><td class="mono">${esc(fmt(tree.alphabeta.value))}</td><td class="mono">${tree.alphabeta.pruned}</td><td class="mono">${tree.leavesAlphabeta}</td><td class="mono">${tree.nodesAlphabeta}</td></tr>
          </tbody></table></div>
        <p class="small muted" style="margin:10px 0 0">${esc(T('visual.compareTreeNote'))}</p>
      </div>` : ''}
      <div class="row" style="margin-top:16px"><a class="btn" href="#/visual">${esc(T('visual.title'))}</a><a class="btn" href="#/learn">${esc(T('nav.learn'))}</a></div>
    `;
    return true;
  };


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
