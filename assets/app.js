/* ============================================================
   AI Final Exam — Study Hub · app.js
   Data loading, store, router and all study views.
   Quiz engine lives in assets/quiz.js (window.Quiz).
   ============================================================ */
(function () {
  'use strict';

  const App = (window.App = {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const view = () => document.getElementById('view');

  /* ---------------------------------------------------------- utils */
  const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  App.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => HTML_ESC[c]);

  App.inline = function (s) {
    let out = App.esc(s);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    return out;
  };

  App.icon = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  App.pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  App.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  App.parseNum = function (raw) {
    if (raw == null) return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    let t = String(raw).trim().replace(/,/g, '.').replace(/−/g, '-').replace(/\s+/g, '');
    if (!t) return null;
    if (/^[\d.+\-*/()]+$/.test(t)) {
      try {
        const val = Function('"use strict";return (' + t + ')')();
        return Number.isFinite(val) ? val : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  App.fmtNum = function (n, digits = 4) {
    if (!Number.isFinite(n)) return String(n);
    if (Number.isInteger(n)) return String(n);
    const r = Number(n.toFixed(digits));
    return String(r);
  };

  App.duration = function (sec) {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
  };

  App.clock = (ts) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  };

  let toastTimer = null;
  App.toast = function (msg, ms = 1900) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  };

  App.modal = function ({ title, body, actions }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      const btns = (actions || [{ label: 'OK', value: true, primary: true }]);
      root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">
        <h3>${App.esc(title)}</h3><p>${App.inline(body)}</p>
        <div class="actions">${btns.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-mi="${i}">${App.esc(b.label)}</button>`).join('')}</div>
      </div></div>`;
      const close = (v) => { root.innerHTML = ''; resolve(v); };
      $$('[data-mi]', root).forEach((b) => b.addEventListener('click', () => close(btns[Number(b.dataset.mi)].value)));
      root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) close(null);
      });
      const first = root.querySelector('[data-mi]');
      if (first) first.focus();
    });
  };

  App.confirm = async function (title, body, { ok = 'Continue', cancel = 'Cancel', danger = false } = {}) {
    const r = await App.modal({
      title, body,
      actions: [{ label: cancel, value: false }, { label: ok, value: true, primary: !danger }],
    });
    return r === true;
  };

  App.diffLabel = (d) => (d === 1 ? 'Easy' : d === 3 ? 'Hard' : 'Medium');
  App.typeLabel = (t) => ({
    mcq: 'Multiple choice', tf: 'True / False', numeric: 'Calculation',
    'code-output': 'Code output', short: 'Written answer', order: 'Ordering',
  }[t] || t);

  App.statusChip = function (p) {
    if (!p.answered) return '<span class="chip">Not started</span>';
    if (p.accuracy >= 80 && p.answered >= Math.max(1, Math.ceil(p.total * 0.7))) return '<span class="chip success">Strong</span>';
    if (p.accuracy < 50) return '<span class="chip danger">Needs work</span>';
    return '<span class="chip warn">In progress</span>';
  };

  /* ---------------------------------------------------------- store */
  const STORE_KEY = 'aifx.v1';
  const DEFAULT_STORE = {
    theme: null,
    answers: {},
    attempts: [],
    checklist: {},
    lastModule: null,
    bookmarks: {},
  };

  App.store = (function () {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STORE);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_STORE, parsed);
    } catch (e) {
      return Object.assign({}, DEFAULT_STORE);
    }
  })();

  App.save = function () {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(App.store)); } catch (e) { /* storage unavailable */ }
  };

  App.recordAnswer = function (q, correct, score, mode) {
    App.store.answers[q.id] = { correct: !!correct, score: Number(score) || 0, ts: Date.now(), mode: mode || 'practice' };
    App.save();
  };

  App.recordAttempt = function (attempt) {
    App.store.attempts = [attempt].concat(App.store.attempts || []).slice(0, 40);
    App.save();
  };

  /* ---------------------------------------------------------- data */
  App.data = {
    course: null,
    modules: [],
    modulesById: new Map(),
    questions: [],
    qById: new Map(),
    byModule: new Map(),
    exams: [],
    examsById: new Map(),
    cheatsheet: null,
  };

  async function getJson(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} · ${url}`);
    return res.json();
  }

  App.loadData = async function () {
    const course = await getJson('data/course.json');
    App.data.course = course;

    const modules = await Promise.all(course.modules.map((m) => getJson(m.file)));
    App.data.modules = modules.map((data, i) => ({ meta: course.modules[i], data }));
    App.data.modules.forEach((m) => App.data.modulesById.set(m.meta.id, m));
    course.modules.forEach((meta) => App.data.byModule.set(meta.id, []));

    const questionFiles = await Promise.all((course.questionFiles || []).map(getJson));
    questionFiles.forEach((doc) => (doc.items || []).forEach((q) => {
      App.data.questions.push(q);
      App.data.qById.set(q.id, q);
      const pool = App.data.byModule.get(q.module);
      if (pool) pool.push(q);
    }));

    const examDocs = await Promise.all((course.exams || []).map((e) => getJson(e.file)));
    App.data.exams = examDocs.map((def) => {
      const sections = (def.sections || []).map((sec) => {
        const questions = (sec.questionIds || []).map((id) => App.data.qById.get(id)).filter(Boolean);
        return { ...sec, questions, marks: questions.reduce((s, q) => s + (q.marks || 0), 0) };
      });
      const marks = sections.reduce((s, sec) => s + sec.marks, 0);
      return { def, sections, marks };
    });
    App.data.exams.forEach((e) => App.data.examsById.set(e.def.id, e));

    if (course.cheatsheet) {
      try { App.data.cheatsheet = await getJson(course.cheatsheet); } catch (e) { App.data.cheatsheet = null; }
    }
  };

  /* ---------------------------------------------------------- derived progress */
  App.overallStats = function () {
    const all = App.data.questions;
    let answered = 0, correct = 0;
    all.forEach((q) => {
      const a = App.store.answers[q.id];
      if (a) { answered++; if (a.correct) correct++; }
    });
    const attempts = App.store.attempts || [];
    const best = attempts.reduce((m, a) => Math.max(m, a.percent || 0), 0);
    let checked = 0, checklistTotal = 0;
    App.data.modules.forEach((m) => {
      (m.data.checklist || []).forEach((_, i) => {
        checklistTotal++;
        if (App.store.checklist[`${m.meta.id}:${i}`]) checked++;
      });
    });
    return {
      total: all.length, answered, correct, accuracy: App.pct(correct, answered),
      attempts: attempts.length, best,
      checklist: checked, checklistTotal,
    };
  };

  App.moduleProgress = function (mid) {
    const qs = App.data.byModule.get(mid) || [];
    let answered = 0, correct = 0;
    qs.forEach((q) => {
      const a = App.store.answers[q.id];
      if (a) { answered++; if (a.correct) correct++; }
    });
    return {
      total: qs.length, answered, correct,
      accuracy: App.pct(correct, answered),
      percent: App.pct(answered, qs.length),
    };
  };

  App.topicStats = function () {
    return App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      return { id: m.meta.id, title: m.data.shortTitle || m.meta.title, ...p };
    });
  };

  App.mistakeQuestions = function () {
    const seen = new Set();
    const out = [];
    Object.keys(App.store.answers)
      .map((id) => ({ q: App.data.qById.get(id), a: App.store.answers[id] }))
      .filter((x) => x.q && x.a && !x.a.correct)
      .sort((x, y) => (y.a.ts || 0) - (x.a.ts || 0))
      .forEach((x) => {
        if (!seen.has(x.q.id)) { seen.add(x.q.id); out.push(x.q); }
      });
    return out;
  };

  App.recommendation = function () {
    const mods = App.topicStats();
    const untouched = mods.find((m) => m.answered === 0);
    if (untouched) {
      return {
        title: 'Start with the foundations',
        body: 'You have not opened any module yet. Read a module, then drill its questions — the early modules define the vocabulary every other topic uses.',
        href: '#/learn/' + untouched.id, label: 'Start this module',
      };
    }
    const attempted = (App.store.attempts || []).length;
    const started = mods.filter((m) => m.answered > 0);
    const weakest = started.slice().sort((a, b) => a.accuracy - b.accuracy)[0];
    const overall = App.overallStats();
    if (weakest && weakest.accuracy < 60) {
      return {
        title: 'Fix your weakest topic',
        body: `Your accuracy in ${weakest.title} is ${weakest.accuracy}%. Drill the questions, read the explanation after each one, then retry.`,
        href: '#/drill/' + weakest.id, label: `Drill ${weakest.title}`,
      };
    }
    if (overall.answered < overall.total * 0.5) {
      return {
        title: 'Build question coverage',
        body: 'Keep working through the practice questions. Aim for at least 80% accuracy before attempting a full mock exam.',
        href: '#/practice', label: 'Open practice',
      };
    }
    if (!attempted) {
      return {
        title: 'Sit your first mock exam',
        body: 'You know the material — now practise under exam conditions with Paper B (120 minutes, 100 marks).',
        href: '#/exam/paper-b', label: 'Start Paper B',
      };
    }
    return {
      title: 'Sit the other paper',
      body: 'Two different papers test the same twelve topics. Simulate Paper C next, then review every wrong answer.',
      href: '#/exam/paper-c', label: 'Start Paper C',
    };
  };

  /* ---------------------------------------------------------- content renderer */
  App.blocksHtml = function (blocks) {
    return (blocks || []).map((b) => {
      switch (b.type) {
        case 'p':
          return `<p>${App.inline(b.text)}</p>`;
        case 'list': {
          const tag = b.ordered ? 'ol' : 'ul';
          return `<${tag}>${(b.items || []).map((i) => `<li>${App.inline(i)}</li>`).join('')}</${tag}>`;
        }
        case 'table':
          return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${(b.head || []).map((h) => `<th>${App.inline(h)}</th>`).join('')}</tr></thead><tbody>${(b.rows || []).map((r) => `<tr>${r.map((c) => `<td>${App.inline(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        case 'formula':
          return `<div class="formula">${App.inline(b.text)}${b.note ? `<span class="note">${App.inline(b.note)}</span>` : ''}</div>`;
        case 'callout': {
          const label = { exam: 'EXAM', tip: 'TIP', trap: 'TRAP', note: 'NOTE' }[b.variant] || 'NOTE';
          return `<div class="callout ${App.esc(b.variant)}"><div class="ct">${label}</div><p>${App.inline(b.text)}</p></div>`;
        }
        case 'code':
          return `<pre class="code">${b.caption ? `<span class="cap">${App.esc(b.caption)}</span>` : ''}<code>${App.esc(b.code)}</code></pre>`;
        case 'steps':
          return `<div class="steps-wrap">${b.title ? `<p><strong>${App.inline(b.title)}</strong></p>` : ''}<ol class="steps">${(b.items || []).map((i) => `<li>${App.inline(i)}</li>`).join('')}</ol></div>`;
        case 'keyval':
          return `<div class="kv">${(b.items || []).map((kv) => `<div class="kv-row"><b>${App.inline(kv.k)}</b><span>${App.inline(kv.v)}</span></div>`).join('')}</div>`;
        case 'example':
          return `<div class="ex-block"><div class="ct">${App.inline(b.title)}</div><p>${App.inline(b.body)}</p></div>`;
        default:
          return '';
      }
    }).join('');
  };

  App.ring = function (percent, label) {
    const p = App.clamp(percent, 0, 100);
    return `<div class="ring" style="--p:${p}" role="img" aria-label="${p}%"><span>${label == null ? p + '%' : label}</span></div>`;
  };

  App.progressbar = (percent) => `<div class="progressbar"><i style="width:${App.clamp(percent, 0, 100)}%"></i></div>`;

  /* ---------------------------------------------------------- router */
  const routes = [
    { re: /^\/$/, render: viewHome },
    { re: /^\/learn$/, render: viewLearn },
    { re: /^\/learn\/(m\d{2})$/, render: viewModule },
    { re: /^\/practice$/, render: viewPractice },
    { re: /^\/drill\/(mixed|weak|mistakes)\/(\d+)$/, render: viewDrillSpecial },
    { re: /^\/drill\/(m\d{2})(?:\/(\d+))?$/, render: viewDrillModule },
    { re: /^\/exam$/, render: viewExams },
    { re: /^\/exam\/([a-z0-9-]+)$/, render: viewExamStart },
    { re: /^\/cheatsheet$/, render: viewCheatsheet },
    { re: /^\/progress$/, render: viewProgress },
    { re: /^\/about$/, render: viewAbout },
  ];

  let currentHash = '/';
  const normalizeHash = (h) => (h || '').replace(/^#/, '') || '/';

  async function onHashChange() {
    const next = normalizeHash(location.hash);
    if (next === currentHash) return;
    const Quiz = window.Quiz;
    if (Quiz && Quiz.isRunning && Quiz.isRunning()) {
      const ok = Quiz.beforeLeave ? await Quiz.beforeLeave(next) : true;
      if (!ok) {
        history.replaceState(null, '', '#' + currentHash);
        return;
      }
    }
    if (Quiz && Quiz.cleanup) Quiz.cleanup();
    currentHash = next;
    await renderRoute();
  }

  async function renderRoute() {
    const hash = currentHash;
    const path = hash.split('?')[0];
    let matched = false;
    for (const r of routes) {
      const m = path.match(r.re);
      if (!m) continue;
      matched = true;
      setActiveNav(path);
      try {
        const result = await r.render(m);
        if (result === false) matched = false;
      } catch (err) {
        console.error(err);
        view().innerHTML = `<div class="card pad"><h2>Something went wrong</h2><p>${App.esc(err.message || String(err))}</p><a class="btn" href="#/">Back to home</a></div>`;
      }
      break;
    }
    if (!matched) {
      setActiveNav(path);
      view().innerHTML = `<div class="card pad center stack"><h2>Page not found</h2><p class="muted">That page does not exist.</p><a class="btn primary" href="#/">Go home</a></div>`;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function setActiveNav(path) {
    let nav = 'home';
    if (path.startsWith('/learn')) nav = 'learn';
    else if (path.startsWith('/practice') || path.startsWith('/drill')) nav = 'practice';
    else if (path.startsWith('/exam')) nav = 'exam';
    else if (path.startsWith('/cheatsheet')) nav = 'cheatsheet';
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
  }

  const mount = (html) => { view().innerHTML = html; };

  function pageTitle(t) {
    document.title = t ? `${t} · AI Final Exam` : 'AI Final Exam — Study Hub';
  }

  function header(title, subtitle) {
    return `<div class="stack" style="margin-bottom:18px">
      <h1 style="margin:0">${App.esc(title)}</h1>
      ${subtitle ? `<p class="muted" style="margin:0">${App.inline(subtitle)}</p>` : ''}
    </div>`;
  }

  /* ---------------------------------------------------------- views: home */
  async function viewHome() {
    pageTitle('');
    const stats = App.overallStats();
    const rec = App.recommendation();
    const mods = App.topicStats();
    const attempts = App.store.attempts || [];
    const bestByExam = {};
    App.data.exams.forEach((e) => { bestByExam[e.def.id] = 0; });
    attempts.forEach((a) => { if (a.examId in bestByExam) bestByExam[a.examId] = Math.max(bestByExam[a.examId], a.percent || 0); });

    const moduleCards = App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      return `<a class="module-card" href="#/learn/${m.meta.id}">
        <div class="row"><span class="num">${m.meta.number}</span><div class="grow"><h3>${App.esc(m.meta.title)}</h3></div></div>
        <p class="small muted" style="margin:8px 0 0">${App.esc(m.meta.blurb)}</p>
        <div class="meta">${App.statusChip(p)}<span class="pct">${p.answered}/${p.total} · ${p.percent}%</span></div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </a>`;
    }).join('');

    const examCards = App.data.exams.map((e) => {
      const best = bestByExam[e.def.id] || 0;
      return `<div class="card pad stack">
        <div class="row between"><div><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:800">Mock exam</div><h3 style="margin:2px 0 0">${App.esc(e.def.title)}</h3></div>${best ? `<span class="chip success">Best ${best}%</span>` : '<span class="chip">Not attempted</span>'}</div>
        <p class="small muted" style="margin:0">${App.esc(e.def.subtitle)}</p>
        <div class="row wrap tiny muted">${e.sections.map((s) => `<span class="chip">${App.esc(s.title.split('—')[0].trim())} · ${s.marks}</span>`).join('')}</div>
        <div class="row"><a class="btn primary sm grow" href="#/exam/${e.def.id}">${best ? 'Retake' : 'Start'} exam</a><a class="btn sm" href="#/learn">Revise first</a></div>
      </div>`;
    }).join('');

    mount(`
      <section class="hero">
        <h1>Master the AI final, one decision at a time</h1>
        <p>Every topic behind Papers B and C — search, minimax, rules and planning, Bayes, expected utility, machine learning and Q-learning — with worked examples, auto-checked practice and two full 100-mark mock exams.</p>
        <div class="hero-facts">
          <span class="fact">${App.data.course.exam.durationMinutes} min · ${App.data.course.exam.totalMarks} marks</span>
          <span class="fact">Closed book</span>
          <span class="fact">12 modules</span>
          <span class="fact">${App.data.questions.length} questions</span>
          <span class="fact">2 full papers</span>
        </div>
        <div class="hero-actions">
          <a class="btn primary" href="#/exam/paper-b">${App.icon('exam')} Start Paper B mock</a>
          <a class="btn ghost" href="#/learn">${App.icon('book')} Study notes</a>
        </div>
      </section>

      <div class="stat-grid" style="margin-top:16px">
        <div class="stat"><div class="l">Practice answered</div><div class="k">${stats.answered}<span class="muted" style="font-size:1rem">/${stats.total}</span></div><div class="sub">unique questions</div></div>
        <div class="stat"><div class="l">Accuracy</div><div class="k">${stats.accuracy}%</div><div class="sub">${stats.correct} correct answers</div></div>
        <div class="stat"><div class="l">Mock exams</div><div class="k">${stats.attempts}</div><div class="sub">best ${stats.best}%</div></div>
        <div class="stat"><div class="l">Self-check</div><div class="k">${stats.checklist}<span class="muted" style="font-size:1rem">/${stats.checklistTotal}</span></div><div class="sub">checklist items</div></div>
      </div>

      <div class="card pad stack" style="margin-top:16px">
        <div class="row between wrap">
          <div class="row">${App.ring(App.pct(stats.answered, stats.total), App.pct(stats.answered, stats.total) + '%')}
            <div><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:800">Recommended next step</div>
            <h3 style="margin:2px 0 2px">${App.esc(rec.title)}</h3>
            <p class="small muted" style="margin:0">${App.esc(rec.body)}</p></div>
          </div>
          <a class="btn primary" href="${rec.href}">${App.esc(rec.label)} ${App.icon('arrow')}</a>
        </div>
      </div>

      <div class="section-title"><h2>Study modules</h2><span class="chip">${mods.filter((m) => m.answered > 0).length}/12 started</span></div>
      <div class="module-grid">${moduleCards}</div>

      <div class="section-title"><h2>Mock exams</h2><span class="chip">120 min each</span></div>
      <div class="module-grid">${examCards}</div>

      <div class="section-title"><h2>Quick tools</h2></div>
      <div class="module-grid">
        <a class="module-card" href="#/drill/mixed/20"><div class="row"><span class="num">20</span><div class="grow"><h3>Mixed quick quiz</h3></div></div><p class="small muted" style="margin:8px 0 0">20 random questions from every module. Takes about 15 minutes.</p></a>
        <a class="module-card" href="#/drill/weak/20"><div class="row"><span class="num">!</span><div class="grow"><h3>Weak-topic drill</h3></div></div><p class="small muted" style="margin:8px 0 0">Questions from the modules where your accuracy is lowest.</p></a>
        <a class="module-card" href="#/drill/mistakes/20"><div class="row"><span class="num">↺</span><div class="grow"><h3>Mistake replay</h3></div></div><p class="small muted" style="margin:8px 0 0">Questions you last answered incorrectly, so mistakes do not repeat.</p></a>
        <a class="module-card" href="#/cheatsheet"><div class="row"><span class="num">≡</span><div class="grow"><h3>One-page cheat sheet</h3></div></div><p class="small muted" style="margin:8px 0 0">All formulas and decision rules in one printable page.</p></a>
      </div>

      <div class="section-title"><h2>About this hub</h2></div>
      <div class="card pad stack">
        <p class="small muted" style="margin:0">Built from the two official preparation papers (Paper B and Paper C, each with its published answer key) for the first-year <strong>Fundamentals of Artificial Intelligence</strong> final exam. Everything is in English so the terminology matches the exam. <a href="#/about">How to use it →</a></p>
      </div>
    `);
  }

  /* ---------------------------------------------------------- views: learn */
  async function viewLearn() {
    pageTitle('Learn');
    const cards = App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      const mins = Math.max(6, (m.data.sections || []).length * 4);
      return `<a class="module-card" href="#/learn/${m.meta.id}" data-search="${App.esc((m.meta.title + ' ' + m.meta.blurb + ' ' + (m.data.examCoverage || []).join(' ')).toLowerCase())}">
        <div class="row"><span class="num">${m.meta.number}</span><div class="grow"><h3>${App.esc(m.meta.title)}</h3></div></div>
        <p class="small muted" style="margin:8px 0 0">${App.esc(m.meta.blurb)}</p>
        <div class="row wrap tiny muted" style="margin-top:8px">${(m.data.examCoverage || []).slice(0, 3).map((c) => `<span class="chip">${App.esc(c)}</span>`).join('')}<span class="chip">~${mins} min</span></div>
        <div class="meta">${App.statusChip(p)}<span class="pct">${p.answered}/${p.total} answered</span></div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </a>`;
    }).join('');

    mount(`
      ${header('Study notes', 'Twelve short modules, written for this exam. Read the notes, answer the worked examples yourself, then drill the module questions.')}
      <div class="card pad" style="margin-bottom:16px">
        <label class="row" style="gap:10px">${App.icon('search')}<input id="learn-search" type="search" placeholder="Search modules, e.g. Bayes, minimax, UCS…" style="flex:1;min-height:44px;border:1.5px solid var(--border-strong);border-radius:12px;padding:8px 12px;background:var(--card);color:var(--text);font-size:.95rem"></label>
        <p class="tiny muted" style="margin:8px 0 0" id="learn-count">${App.data.modules.length} modules</p>
      </div>
      <div class="module-grid" id="learn-grid">${cards}</div>
    `);

    const input = $('#learn-search');
    const grid = $('#learn-grid');
    const count = $('#learn-count');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      $$('[data-search]', grid).forEach((el) => {
        const hit = !q || el.dataset.search.includes(q);
        el.style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      count.textContent = `${shown} module${shown === 1 ? '' : 's'}`;
    });
  }

  /* ---------------------------------------------------------- views: module */
  async function viewModule(match) {
    const mid = match[1];
    const entry = App.data.modulesById.get(mid);
    if (!entry) return false;
    const { meta, data } = entry;
    App.store.lastModule = mid;
    App.save();
    pageTitle(data.shortTitle || meta.title);
    const p = App.moduleProgress(mid);
    const qCount = (App.data.byModule.get(mid) || []).length;

    const sectionChips = (data.sections || []).map((s, i) =>
      `<button class="chip" data-scroll="sec-${App.esc(s.id)}">${i + 1}. ${App.esc(s.heading)}</button>`).join('');

    mount(`
      <div class="crumbs"><a href="#/learn">Learn</a> ${App.icon('arrow', 'ic')} <span>Module ${meta.number}</span></div>
      <div class="module-head stack">
        <div class="eyebrow">Module ${meta.number} · ${qCount} questions · ~${Math.max(6, (data.sections || []).length * 4)} min read</div>
        <h1 style="margin:0">${App.esc(data.title)}</h1>
        <p class="muted" style="margin:0">${App.inline(data.summary)}</p>
        <div class="row wrap tiny">${(data.examCoverage || []).map((c) => `<span class="chip accent">${App.esc(c)}</span>`).join('')}${App.statusChip(p)}<span class="chip">Accuracy ${p.accuracy}%</span></div>
        <div class="row wrap">
          <a class="btn primary sm" href="#/drill/${mid}">${App.icon('target')} Drill ${qCount} questions</a>
          <a class="btn sm" href="#/drill/${mid}/5">Quick 5</a>
        </div>
      </div>

      <div class="tabs" role="tablist">
        <button data-tab="notes" class="active" role="tab">Notes</button>
        <button data-tab="practice" role="tab">Practice (${qCount})</button>
        <button data-tab="checklist" role="tab">Checklist (${(data.checklist || []).length})</button>
      </div>
      <div id="module-tab"></div>
    `);

    const tabEl = $('#module-tab');
    const notesHtml = `
      <div class="row wrap" style="margin-bottom:14px">${sectionChips}</div>
      ${(data.sections || []).map((s, i) => `<section class="note-section" id="sec-${App.esc(s.id)}">
        <h2><span class="sidx">${i + 1}</span>${App.esc(s.heading)}</h2>
        <div class="blocks">${App.blocksHtml(s.blocks)}</div>
      </section>`).join('')}
      <div class="section-title"><h2>Key definitions</h2></div>
      <div class="card pad"><div class="definitions gk">${(data.definitions || []).map((d) => `<div><div class="dk">${App.esc(d.term)}</div><div class="small muted">${App.inline(d.definition)}</div></div>`).join('')}</div></div>
      <div class="section-title"><h2>Formulas to memorise</h2></div>
      <div class="card pad stack">${(data.formulas || []).map((f) => `<div><div class="row between wrap"><strong>${App.esc(f.name)}</strong></div><div class="formula">${App.inline(f.text)}</div>${f.when ? `<p class="tiny muted" style="margin:0">${App.inline(f.when)}</p>` : ''}</div>`).join('')}</div>
      <div class="section-title"><h2>Exam tips</h2></div>
      <div class="card pad"><ul class="small" style="margin:0;padding-left:20px">${(data.examTips || []).map((t) => `<li>${App.inline(t)}</li>`).join('')}</ul></div>
      <div class="section-title"><h2>Common traps</h2></div>
      <div class="card pad"><ul class="small" style="margin:0;padding-left:20px">${(data.commonTraps || []).map((t) => `<li>${App.inline(t)}</li>`).join('')}</ul></div>
      <div class="row" style="margin-top:18px"><a class="btn primary" href="#/drill/${mid}">Now drill these ${qCount} questions ${App.icon('arrow')}</a></div>
    `;

    const practiceHtml = (() => {
      const qs = App.data.byModule.get(mid) || [];
      if (!qs.length) return '<p class="muted">No questions loaded for this module.</p>';
      return `<div class="card pad stack" style="margin-bottom:14px"><div class="row between wrap"><div><h3 style="margin:0">Module question bank</h3><p class="small muted" style="margin:2px 0 0">Answer, get instant feedback, read the explanation. Progress is saved automatically on this device.</p></div><a class="btn primary sm" href="#/drill/${mid}">Start drill</a></div></div>
        ${qs.map((q, i) => {
        const a = App.store.answers[q.id];
        return `<div class="card pad" style="margin-bottom:10px">
          <div class="row between wrap">
            <div class="row" style="gap:8px"><span class="chip accent">Q${i + 1}</span><span class="chip">${App.typeLabel(q.type)}</span><span class="chip">${q.marks} marks</span>${App.esc(q.source) ? `<span class="chip">${App.esc(q.source)}</span>` : ''}</div>
            ${a ? (a.correct ? '<span class="chip success">Solved</span>' : '<span class="chip danger">Missed</span>') : ''}
          </div>
          <p class="small" style="margin:8px 0 0">${App.inline(q.prompt.length > 160 ? q.prompt.slice(0, 160) + '…' : q.prompt)}</p>
        </div>`;
      }).join('')}`;
    })();

    const checklistHtml = (() => {
      const items = data.checklist || [];
      return `<div class="card pad stack"><div><h3 style="margin:0">Can you do all of this without notes?</h3><p class="small muted" style="margin:2px 0 0">Tick each item only when you can do it unaided. Your ticks are saved on this device.</p></div>
        <div class="checklist">${items.map((c, i) => {
        const key = `${mid}:${i}`;
        const done = !!App.store.checklist[key];
        return `<label class="check ${done ? 'done' : ''}"><input type="checkbox" data-check="${App.esc(key)}" ${done ? 'checked' : ''}><span>${App.inline(c)}</span></label>`;
      }).join('')}</div></div>`;
    })();

    const renderTab = (tab) => {
      tabEl.innerHTML = tab === 'notes' ? notesHtml : tab === 'practice' ? practiceHtml : checklistHtml;
      $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      if (tab === 'notes') {
        $$('[data-scroll]', tabEl).forEach((b) => b.addEventListener('click', () => {
          const target = document.getElementById(b.dataset.scroll);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }));
      }
      if (tab === 'checklist') {
        $$('[data-check]', tabEl).forEach((cb) => cb.addEventListener('change', () => {
          const key = cb.dataset.check;
          if (cb.checked) App.store.checklist[key] = true; else delete App.store.checklist[key];
          App.save();
          cb.closest('.check').classList.toggle('done', cb.checked);
        }));
      }
    };
    $$('.tabs button').forEach((b) => b.addEventListener('click', () => renderTab(b.dataset.tab)));
    renderTab('notes');
  }

  /* ---------------------------------------------------------- views: practice */
  async function viewPractice() {
    pageTitle('Practice');
    const stats = App.overallStats();
    const mistakeCount = App.mistakeQuestions().length;
    const moduleCards = App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      return `<div class="card pad" style="margin-bottom:10px">
        <div class="row between wrap">
          <div><strong>${m.meta.number}. ${App.esc(m.data.shortTitle || m.meta.title)}</strong>
          <div class="tiny muted">${p.answered}/${p.total} answered · accuracy ${p.accuracy}%</div></div>
          <div class="row"><a class="btn sm" href="#/drill/${m.meta.id}/5">Quick 5</a><a class="btn sm primary" href="#/drill/${m.meta.id}">Drill all ${p.total}</a></div>
        </div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </div>`;
    }).join('');

    mount(`
      ${header('Practice', 'Every question is auto-checked against the official answer key. Wrong answers are saved so you can replay them.')}
      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="l">Questions</div><div class="k">${stats.total}</div><div class="sub">${stats.answered} attempted</div></div>
        <div class="stat"><div class="l">Accuracy</div><div class="k">${stats.accuracy}%</div><div class="sub">${stats.correct} correct</div></div>
        <div class="stat"><div class="l">Mistakes to replay</div><div class="k">${mistakeCount}</div><div class="sub">last answer wrong</div></div>
        <div class="stat"><div class="l">Checks done</div><div class="k">${stats.checklist}</div><div class="sub">checklist items</div></div>
      </div>

      <div class="section-title"><h2>Mixed drills</h2></div>
      <div class="module-grid">
        <div class="card pad stack"><h3 style="margin:0">Quick 10</h3><p class="small muted" style="margin:0">Ten random questions from all 12 modules — a fast warm-up.</p><a class="btn primary sm" href="#/drill/mixed/10">Start →</a></div>
        <div class="card pad stack"><h3 style="margin:0">Mixed 20</h3><p class="small muted" style="margin:0">Twenty random questions, roughly 15 minutes.</p><a class="btn primary sm" href="#/drill/mixed/20">Start →</a></div>
        <div class="card pad stack"><h3 style="margin:0">Weak topics</h3><p class="small muted" style="margin:0">Pull questions from your lowest-accuracy modules.</p><a class="btn primary sm" href="#/drill/weak/20">Start →</a></div>
        <div class="card pad stack"><h3 style="margin:0">Mistake replay</h3><p class="small muted" style="margin:0">${mistakeCount ? `${mistakeCount} questions you last got wrong.` : 'No mistakes saved yet — do a drill first.'}</p><a class="btn primary sm" href="#/drill/mistakes/20">Start →</a></div>
      </div>

      <div class="section-title"><h2>Drill by module</h2></div>
      ${moduleCards}
    `);
  }

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  async function viewDrillModule(match) {
    const mid = match[1];
    const n = match[2] ? Number(match[2]) : null;
    const entry = App.data.modulesById.get(mid);
    if (!entry) return false;
    let qs = (App.data.byModule.get(mid) || []).slice();
    qs = shuffled(qs);
    if (n) qs = qs.slice(0, Math.min(n, qs.length));
    pageTitle(`Drill · ${entry.data.shortTitle || entry.meta.title}`);
    if (!window.Quiz) return false;
    window.Quiz.startPractice({ questions: qs, title: `${entry.meta.number}. ${entry.data.shortTitle || entry.meta.title}`, backHash: '#/learn/' + mid, mode: 'practice', sessionLabel: 'Module drill' });
    return true;
  }

  async function viewDrillSpecial(match) {
    const kind = match[1];
    const n = Math.max(1, Math.min(50, Number(match[2]) || 20));
    let title = '';
    let backHash = '#/practice';
    let pool = [];
    if (kind === 'mixed') {
      title = 'Mixed quick quiz';
      pool = shuffled(App.data.questions);
    } else if (kind === 'weak') {
      const weak = App.topicStats().filter((m) => m.answered > 0).sort((a, b) => a.accuracy - b.accuracy);
      const ids = (weak.length ? weak.slice(0, 3) : App.topicStats().slice(0, 2)).map((m) => m.id);
      pool = shuffled(App.data.questions.filter((q) => ids.includes(q.module)));
      title = 'Weak-topic drill';
      backHash = '#/progress';
    } else {
      title = 'Mistake replay';
      pool = shuffled(App.mistakeQuestions());
      backHash = '#/practice';
      if (!pool.length) {
        mount(`${header('Mistake replay')}<div class="card pad stack"><p class="muted" style="margin:0">No mistakes saved yet. Do a practice drill or a mock exam first — wrong answers will show up here.</p><a class="btn primary" href="#/practice">Go to practice</a></div>`);
        return true;
      }
    }
    if (!pool.length) {
      mount(`${header(title)}<div class="card pad stack"><p class="muted" style="margin:0">No questions available for this drill yet.</p><a class="btn primary" href="#/practice">Go to practice</a></div>`);
      return true;
    }
    pageTitle(title);
    window.Quiz.startPractice({ questions: pool.slice(0, n), title, backHash, mode: 'practice', sessionLabel: title });
    return true;
  }

  /* ---------------------------------------------------------- views: exams */
  async function viewExams() {
    pageTitle('Mock exams');
    const attempts = App.store.attempts || [];
    const cards = App.data.exams.map((e) => {
      const best = attempts.filter((a) => a.examId === e.def.id).reduce((m, a) => Math.max(m, a.percent || 0), 0);
      const rows = e.sections.map((s) => `<tr><td>${App.esc(s.title)}</td><td>${s.questions.length}</td><td>${s.marks}</td></tr>`).join('');
      return `<div class="card pad stack">
        <div class="row between wrap"><div><h3 style="margin:0">${App.esc(e.def.title)}</h3><p class="small muted" style="margin:2px 0 0">${App.esc(e.def.subtitle)}</p></div>${best ? `<span class="chip success">Best ${best}%</span>` : '<span class="chip warn">Not attempted</span>'}</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Section</th><th>Questions</th><th>Marks</th></tr></thead><tbody>${rows}<tr><th>Total</th><th>${e.sections.reduce((s, x) => s + x.questions.length, 0)}</th><th>${e.marks}</th></tr></tbody></table></div>
        <div class="row"><a class="btn primary" href="#/exam/${e.def.id}">${best ? 'Retake exam' : 'Start exam'} ${App.icon('arrow')}</a></div>
      </div>`;
    }).join('');

    const history = attempts.length ? attempts.slice(0, 8).map((a) => `<div class="attempt">
        <span class="badge-lg ${a.percent >= 70 ? 'ok' : a.percent >= 50 ? 'mid' : 'bad'}">${a.percent}%</span>
        <div class="grow"><strong>${App.esc(a.examTitle || a.examId)}</strong><div class="tiny muted">${App.clock(a.ts)} · ${a.score}/${a.total} marks · ${App.duration(a.durationSec || 0)}</div></div>
      </div>`).join('') : '<p class="small muted" style="margin:0">No attempts yet. Your results will be saved on this device.</p>';

    mount(`
      ${header('Mock exams', 'Two complete papers, 120 minutes and 100 marks each, exactly like the real exam. Objective questions are auto-marked; written answers are self-assessed with the official marking rubric.')}
      <div class="card pad stack" style="margin-bottom:16px">
        <h3 style="margin:0">Exam rules</h3>
        <div class="gk">
          <div class="kv-row"><b>Time</b><span>120:00 countdown. The paper submits automatically at 0:00.</span></div>
          <div class="kv-row"><b>Open book</b><span>Closed book. Try it with no notes — that is what makes the mock useful.</span></div>
          <div class="kv-row"><b>Marking</b><span>MCQ + True/False + calculations + code output are auto-checked. Written answers use the exam rubric self-check.</span></div>
          <div class="kv-row"><b>Navigation</b><span>Move freely between questions, flag questions for review, submit when ready.</span></div>
        </div>
      </div>
      <div class="stack">${cards}</div>
      <div class="section-title"><h2>Attempt history</h2></div>
      <div class="card pad">${history}</div>
    `);
  }

  async function viewExamStart(match) {
    const exam = App.data.examsById.get(match[1]);
    if (!exam) return false;
    pageTitle(exam.def.title);
    const attempts = (App.store.attempts || []).filter((a) => a.examId === exam.def.id);
    const best = attempts.reduce((m, a) => Math.max(m, a.percent || 0), 0);
    const rows = exam.sections.map((s) => `<tr><td>${App.esc(s.title)}</td><td>${s.questions.length}</td><td>${s.marks}</td></tr>`).join('');
    mount(`
      <div class="crumbs"><a href="#/exam">Mock exams</a> ${App.icon('arrow', 'ic')} <span>${App.esc(exam.def.title)}</span></div>
      <div class="module-head stack">
        <div class="eyebrow">Closed book · ${exam.def.durationMinutes} minutes · ${exam.marks} marks</div>
        <h1 style="margin:0">${App.esc(exam.def.title)}</h1>
        <p class="muted" style="margin:0">${App.esc(exam.def.subtitle)}</p>
        ${best ? `<div class="row"><span class="chip success">Your best: ${best}%</span><span class="chip">${attempts.length} attempt${attempts.length === 1 ? '' : 's'}</span></div>` : ''}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Section</th><th>Questions</th><th>Marks</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="callout exam"><div class="ct">Before you start</div><p>Find a quiet place, keep paper and a calculator ready, and do not open your notes. The timer starts when you click Start. Answers are saved in memory for this attempt only — submit before closing the tab.</p></div>
        <div class="row wrap"><button class="btn primary" id="start-exam">${App.icon('clock')} Start ${exam.def.durationMinutes}-minute exam</button><a class="btn" href="#/exam">Back to exams</a></div>
      </div>
    `);
    $('#start-exam').addEventListener('click', () => {
      if (window.Quiz) window.Quiz.startExam(exam);
    });
    return true;
  }

  /* ---------------------------------------------------------- views: cheatsheet */
  async function viewCheatsheet() {
    pageTitle('Cheat sheet');
    const sheet = App.data.cheatsheet;
    if (!sheet) {
      mount(`${header('Cheat sheet')}<div class="card pad"><p class="muted">Cheat sheet data not loaded.</p></div>`);
      return true;
    }
    const sections = (sheet.sections || []).map((sec) => `
      <div class="section-title" id="sheet-${App.esc(sec.id)}"><h2>${App.esc(sec.title)}</h2></div>
      <div class="sheet-grid">${(sec.cards || []).map((c) => `<div class="sheet-card">
        <h3>${App.esc(c.title)}</h3>
        ${c.formula ? `<div class="f">${App.inline(c.formula)}</div>` : ''}
        ${(c.points || []).length ? `<ul>${c.points.map((p) => `<li>${App.inline(p)}</li>`).join('')}</ul>` : ''}
        ${c.trap ? `<div class="trap">⚠ ${App.inline(c.trap)}</div>` : ''}
      </div>`).join('')}</div>`).join('');

    const method = sheet.methodTable ? `<div class="section-title" id="sheet-methods"><h2>${App.esc(sheet.methodTable.title || 'Choosing the right method')}</h2></div>
      <div class="card pad"><div class="tbl-wrap"><table class="tbl"><thead><tr>${sheet.methodTable.head.map((h) => `<th>${App.esc(h)}</th>`).join('')}</tr></thead><tbody>${sheet.methodTable.rows.map((r) => `<tr>${r.map((c) => `<td>${App.inline(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>` : '';

    const plan = sheet.examPlan ? `<div class="section-title" id="sheet-plan"><h2>Exam-day time plan</h2></div>
      <div class="card pad"><ul class="timeline">${sheet.examPlan.map((p) => `<li><span class="t">${App.esc(p.time)}</span><span>${App.inline(p.action)}</span></li>`).join('')}</ul></div>` : '';

    const nav = (sheet.sections || []).map((s) => `<button class="chip" data-go="sheet-${App.esc(s.id)}">${App.esc(s.title)}</button>`).join('');

    mount(`
      ${header('One-page cheat sheet', 'Every formula, decision rule and trap from the two papers. Print it (or keep it open on your phone) for the final revision pass.')}
      <div class="row wrap" style="margin-bottom:10px">${nav}<button class="chip" id="print-sheet">🖨 Print / save as PDF</button></div>
      ${sections}
      ${method}
      ${plan}
    `);
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.go);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    $('#print-sheet').addEventListener('click', () => window.print());
    return true;
  }

  /* ---------------------------------------------------------- views: progress */
  async function viewProgress() {
    pageTitle('Progress');
    const stats = App.overallStats();
    const mods = App.topicStats();
    const attempts = App.store.attempts || [];
    const mistakes = App.mistakeQuestions().slice(0, 12);
    const recent = Object.keys(App.store.answers)
      .map((id) => ({ q: App.data.qById.get(id), a: App.store.answers[id] }))
      .filter((x) => x.q)
      .sort((a, b) => (b.a.ts || 0) - (a.a.ts || 0))
      .slice(0, 10);

    const moduleRows = mods.map((m) => `<div class="topic-row">
      <div><strong>${App.esc(m.title)}</strong><div class="tiny muted">${m.answered}/${m.total} answered · accuracy ${m.accuracy}%</div></div>
      <span class="badge-lg ${m.accuracy >= 75 ? 'ok' : m.answered && m.accuracy >= 50 ? 'mid' : 'bad'}">${m.answered ? m.accuracy + '%' : '—'}</span>
      <div class="bar">${App.progressbar(m.percent)}</div>
    </div>`).join('');

    const recentRows = recent.length ? recent.map((x) => `<div class="topic-row">
      <div class="row" style="gap:8px"><span class="chip ${x.a.correct ? 'success' : 'danger'}">${x.a.correct ? 'OK' : 'MISS'}</span><span class="small">${App.inline(x.q.prompt.slice(0, 110))}${x.q.prompt.length > 110 ? '…' : ''}</span></div>
      <span class="tiny muted">${App.esc(App.typeLabel(x.q.type))}</span>
    </div>`).join('') : '<p class="small muted" style="margin:0">Nothing answered yet.</p>';

    const mistakeRows = mistakes.length ? mistakes.map((q) => `<div class="topic-row">
      <div><span class="small">${App.inline(q.prompt.slice(0, 110))}${q.prompt.length > 110 ? '…' : ''}</span><div class="tiny muted">${App.esc(q.topic)} · ${q.marks} marks</div></div>
      <a class="btn sm" href="#/drill/${q.module}/5">Practise</a>
    </div>`).join('') : '<p class="small muted" style="margin:0">No mistakes saved. Keep it that way.</p>';

    const attemptRows = attempts.length ? attempts.slice(0, 10).map((a) => `<div class="attempt">
      <span class="badge-lg ${a.percent >= 70 ? 'ok' : a.percent >= 50 ? 'mid' : 'bad'}">${a.percent}%</span>
      <div class="grow"><strong>${App.esc(a.examTitle || a.examId)}</strong><div class="tiny muted">${App.clock(a.ts)} · ${a.score}/${a.total} marks · ${App.duration(a.durationSec || 0)}</div></div>
    </div>`).join('') : '<p class="small muted" style="margin:0">No mock exams yet. <a href="#/exam">Take one →</a></p>';

    mount(`
      ${header('Your progress', 'Saved on this device only — nothing is uploaded. Clearing browser data or using another device resets it.')}
      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="l">Questions</div><div class="k">${stats.answered}<span class="muted" style="font-size:1rem">/${stats.total}</span></div><div class="sub">${App.pct(stats.answered, stats.total)}% coverage</div></div>
        <div class="stat"><div class="l">Accuracy</div><div class="k">${stats.accuracy}%</div><div class="sub">over ${stats.answered} attempts</div></div>
        <div class="stat"><div class="l">Mocks taken</div><div class="k">${stats.attempts}</div><div class="sub">best ${stats.best}%</div></div>
        <div class="stat"><div class="l">Checklist</div><div class="k">${stats.checklist}</div><div class="sub">of ${stats.checklistTotal} self-checks</div></div>
      </div>

      <div class="section-title"><h2>Mastery by module</h2></div>
      <div class="card pad">${moduleRows}</div>

      <div class="section-title"><h2>Replay these mistakes</h2><a class="btn sm" href="#/drill/mistakes/20">Drill mistakes</a></div>
      <div class="card pad">${mistakeRows}</div>

      <div class="section-title"><h2>Recent activity</h2></div>
      <div class="card pad">${recentRows}</div>

      <div class="section-title"><h2>Mock exam attempts</h2></div>
      <div class="card pad">${attemptRows}</div>

      <div class="section-title"><h2>Reset</h2></div>
      <div class="card pad row between wrap"><p class="small muted" style="margin:0">Delete all answers, attempts and checklist ticks on this device.</p><button class="btn sm" id="reset-progress">Reset progress</button></div>
    `);

    $('#reset-progress').addEventListener('click', async () => {
      const ok = await App.confirm('Reset all progress?', 'This deletes your answers, mock exam attempts and checklist ticks on this device. It cannot be undone.', { ok: 'Reset everything', danger: true, cancel: 'Keep my progress' });
      if (!ok) return;
      App.store.answers = {};
      App.store.attempts = [];
      App.store.checklist = {};
      App.store.bookmarks = {};
      App.save();
      App.toast('Progress reset');
      renderRoute();
    });
  }

  /* ---------------------------------------------------------- views: about */
  async function viewAbout() {
    pageTitle('About');
    mount(`
      ${header('About this study hub', 'Built from the two official preparation papers for the final exam. Everything is on one static site, no account needed.')}
      <div class="card pad stack">
        <h3>What is inside</h3>
        <ul class="small" style="margin:0;padding-left:20px">
          <li><strong>12 study modules</strong> — one per exam topic, each with definitions, worked examples, a formula box, exam tips and a self-check list.</li>
          <li><strong>${App.data.questions.length} questions</strong> — auto-checked MCQ, true/false, multi-step calculations, Python code output, ordering and written-answer questions with rubrics.</li>
          <li><strong>2 full mock exams</strong> — Paper B and Paper C, 120 minutes and 100 marks each, with the published marking scheme.</li>
          <li><strong>One-page cheat sheet</strong> — all formulas and decision rules, printable.</li>
        </ul>
        <h3>How to use it</h3>
        <div class="gk">
          <div class="kv-row"><b>1. Learn</b><span>Read a module, re-do each worked example on paper, tick the checklist.</span></div>
          <div class="kv-row"><b>2. Drill</b><span>Answer the module questions and read every explanation — even for correct answers.</span></div>
          <div class="kv-row"><b>3. Replay</b><span>Replay mistakes until your accuracy is above 80% in every module.</span></div>
          <div class="kv-row"><b>4. Simulate</b><span>Sit Paper B and Paper C under timed, closed-book conditions, then review every wrong answer.</span></div>
        </div>
        <h3>Exam format</h3>
        <p class="small muted" style="margin:0">${App.data.course.exam.durationMinutes} minutes · ${App.data.course.exam.totalMarks} marks · closed book · case study: ${App.esc(App.data.course.exam.caseStudy)}. Sections: multiple choice (20), true/false (10), calculations and algorithmic procedures (35), Python code reading (15), integrated understanding (20).</p>
        <h3>Honest disclaimer</h3>
        <p class="small muted" style="margin:0">This is a study aid generated from the two preparation papers. The explanations are written to match the published answer keys, but always check anything unclear with your instructor. Progress is stored in your browser's localStorage on this device.</p>
      </div>
      <div class="row" style="margin-top:16px"><a class="btn" href="#/">Back to home</a></div>
    `);
  }

  /* ---------------------------------------------------------- boot */
  function showLoadError(err) {
    console.error(err);
    mount(`<div class="card pad stack">
      <h2 style="margin:0">Study data could not load</h2>
      <p class="muted" style="margin:0">The page needs to be served over HTTP (for example GitHub Pages, or a local server). Opening <code>index.html</code> directly from disk blocks the data files.</p>
      <p class="small muted" style="margin:0">Local preview: run <code>python -m http.server 8000</code> in the repo folder, then open <code>http://localhost:8000</code>.</p>
      <p class="tiny muted" style="margin:0">${App.esc(err.message || String(err))}</p>
      <button class="btn primary" onclick="location.reload()">Try again</button>
    </div>`);
  }

  function applyTheme() {
    const pref = App.store.theme;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const dark = pref ? pref === 'dark' : mql.matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.innerHTML = App.icon(dark ? 'sun' : 'moon');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#0a0f1e' : '#f4f6fb';
  }

  function bindShell() {
    applyTheme();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!App.store.theme) applyTheme(); });
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      App.store.theme = dark ? 'light' : 'dark';
      App.save();
      applyTheme();
    });
  }

  function boot() {
    bindShell();
    App.loadData()
      .then(() => {
        currentHash = normalizeHash(location.hash);
        window.addEventListener('hashchange', onHashChange);
        renderRoute();
        if (window.Quiz && window.Quiz.setHooks) {
          window.Quiz.setHooks({ onRouteRequest: (hash) => { location.hash = hash; } });
        }
      })
      .catch(showLoadError);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
