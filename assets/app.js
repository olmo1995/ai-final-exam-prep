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
  const L10N = window.L10N || { lang: 'en', t: (k) => k, pick: (o) => (typeof o === 'string' ? o : (o && o.en) || '') };
  const T = (k, p) => L10N.t(k, p);
  const P = (o) => L10N.pick(o);
  const escT = (k, p) => App.esc(T(k, p));
  App.t = T;
  App.pick = P;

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
      const previousFocus = document.activeElement;
      const previousId = previousFocus && previousFocus.id ? previousFocus.id : '';
      const btns = (actions || [{ label: 'OK', value: true, primary: true }]);
      root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-body">
        <h3 id="modal-title">${App.esc(title)}</h3><p id="modal-body">${App.inline(body)}</p>
        <div class="actions">${btns.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-mi="${i}">${App.esc(b.label)}</button>`).join('')}</div>
      </div></div>`;
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(null); return; }
        if (e.key !== 'Tab') return;
        const focusables = $$('[data-mi]', root);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      const close = (v) => {
        document.removeEventListener('keydown', onKey);
        root.innerHTML = '';
        resolve(v);
        const target = previousFocus && previousFocus.isConnected ? previousFocus : (previousId ? document.getElementById(previousId) : null);
        if (target && target.focus) target.focus();
      };
      document.addEventListener('keydown', onKey);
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

  App.diffLabel = (d) => T(d === 1 ? 'difficulty.easy' : d === 3 ? 'difficulty.hard' : 'difficulty.medium');
  App.typeLabel = (t) => ({
    mcq: T('quiz.typeMcq'), tf: T('quiz.typeTf'), numeric: T('quiz.typeNumeric'),
    'code-output': T('quiz.typeCodeOutput'), short: T('quiz.typeShort'), order: T('quiz.typeOrder'),
  }[t] || t);

  App.statusChip = function (p) {
    if (!p.answered) return '<span class="chip">' + T('status.notStarted') + '</span>';
    if (p.accuracy >= 80 && p.answered >= Math.max(1, Math.ceil(p.total * 0.7))) return '<span class="chip success">' + T('status.strong') + '</span>';
    if (p.accuracy < 50) return '<span class="chip danger">' + T('status.needsWork') + '</span>';
    return '<span class="chip warn">' + T('status.inProgress') + '</span>';
  };

  /* ---------------------------------------------------------- store */
  const STORE_KEY = 'aifx.v1';
  const DEFAULT_STORE = {
    theme: null,
    lang: null,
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
    visualIndex: [],
    visualConcepts: null,
    moduleEs: null,
    moduleNotesEs: null,
    cheatsheetEs: null,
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

    // Visual learning layer + Spanish module metadata (optional files: tolerate absence).
    try {
      const idx = await getJson('data/traces/index.json');
      App.data.visualIndex = (idx && idx.traces) || [];
    } catch (e) { App.data.visualIndex = []; }
    try { App.data.visualConcepts = await getJson('data/visual-concepts.json'); } catch (e) { App.data.visualConcepts = null; }
    try {
      const es = await getJson('data/i18n/modules.es.json');
      App.data.moduleEs = (es && es.modules) || null;
    } catch (e) { App.data.moduleEs = null; }
    try {
      const [nA, nB] = await Promise.all([
        getJson('data/i18n/notes-m01-m06.es.json').catch(() => null),
        getJson('data/i18n/notes-m07-m12.es.json').catch(() => null),
      ]);
      App.data.moduleNotesEs = Object.assign({}, (nA && nA.modules) || {}, (nB && nB.modules) || {});
    } catch (e) { App.data.moduleNotesEs = null; }
    try { App.data.cheatsheetEs = await getJson('data/i18n/cheatsheet.es.json'); } catch (e) { App.data.cheatsheetEs = null; }
    if (window.Visual && window.Visual.setData) {
      window.Visual.setData({ index: App.data.visualIndex, concepts: App.data.visualConcepts });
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

  /** Module texts in the current interface language (English is the source, Spanish optional). */
  App.moduleText = function (entry) {
    const base = {
      title: entry.meta.title,
      shortTitle: entry.data.shortTitle || entry.meta.title,
      blurb: entry.meta.blurb || '',
      summary: entry.data.summary || '',
      sections: entry.data.sections || [],
      learningGoals: entry.data.learningGoals || [],
      examTips: entry.data.examTips || [],
      commonTraps: entry.data.commonTraps || [],
      checklist: entry.data.checklist || [],
    };
    const tr = L10N.lang === 'es' && App.data.moduleEs && App.data.moduleEs[entry.meta.id];
    if (!tr) return base;
    return {
      title: tr.title || base.title,
      shortTitle: tr.shortTitle || base.shortTitle,
      blurb: tr.blurb || base.blurb,
      summary: tr.summary || base.summary,
      sections: base.sections.map((s, i) => Object.assign({}, s, { heading: (tr.sectionHeadings && tr.sectionHeadings[i]) || s.heading })),
      learningGoals: tr.learningGoals || base.learningGoals,
      examTips: tr.examTips || base.examTips,
      commonTraps: tr.commonTraps || base.commonTraps,
      checklist: tr.checklist || base.checklist,
    };
  };

  const esNote = (mid) => (L10N.lang === 'es' && App.data.moduleNotesEs ? App.data.moduleNotesEs[mid] : null);
  App.noteBlocks = function (mid, si) {
    const tr = esNote(mid);
    const sec = tr && tr.sections && tr.sections[si];
    return sec && sec.blocks;
  };
  App.noteDefinitions = function (mid) { const tr = esNote(mid); return tr && tr.definitions; };
  App.noteFormulas = function (mid) { const tr = esNote(mid); return tr && tr.formulas; };

  App.topicStats = function () {
    return App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      return { id: m.meta.id, title: App.moduleText(m).shortTitle, ...p };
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
      return { titleKey: 'home.rec.foundationsTitle', bodyKey: 'home.rec.foundationsBody', labelKey: 'home.rec.foundationsAction', params: {}, href: '#/learn/' + untouched.id };
    }
    const attempted = (App.store.attempts || []).length;
    const started = mods.filter((m) => m.answered > 0);
    const weakest = started.slice().sort((a, b) => a.accuracy - b.accuracy)[0];
    const overall = App.overallStats();
    if (weakest && weakest.accuracy < 60) {
      return { titleKey: 'home.rec.weakestTitle', bodyKey: 'home.rec.weakestBody', labelKey: 'home.rec.weakestAction', params: { topic: weakest.title, pct: weakest.accuracy }, href: '#/drill/' + weakest.id };
    }
    if (overall.answered < overall.total * 0.5) {
      return { titleKey: 'home.rec.coverageTitle', bodyKey: 'home.rec.coverageBody', labelKey: 'home.rec.coverageAction', params: {}, href: '#/practice' };
    }
    if (!attempted) {
      return { titleKey: 'home.rec.mockTitle', bodyKey: 'home.rec.mockBody', labelKey: 'home.rec.mockAction', params: {}, href: '#/exam/paper-b' };
    }
    return { titleKey: 'home.rec.otherTitle', bodyKey: 'home.rec.otherBody', labelKey: 'home.rec.otherAction', params: {}, href: '#/exam/paper-c' };
  };

  /* ---------------------------------------------------------- content renderer */
  function mergeTranslatedBlock(base, tr) {
    if (!tr || tr.type !== base.type) return base;
    const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length;
    switch (base.type) {
      case 'p': return Object.assign({}, base, { text: tr.text || base.text });
      case 'list': return Object.assign({}, base, { items: same(tr.items, base.items) ? tr.items : base.items });
      case 'table': return Object.assign({}, base, {
        head: same(tr.head, base.head) ? tr.head : base.head,
        rows: same(tr.rows, base.rows) ? base.rows.map((r, i) => (same(tr.rows[i], r) ? tr.rows[i] : r)) : base.rows,
      });
      case 'formula': return Object.assign({}, base, { text: tr.text || base.text, note: tr.note !== undefined ? tr.note : base.note });
      case 'callout': return Object.assign({}, base, { title: tr.title || base.title, text: tr.text || base.text });
      case 'steps': return Object.assign({}, base, { title: tr.title || base.title, items: same(tr.items, base.items) ? tr.items : base.items });
      case 'keyval': return Object.assign({}, base, {
        items: (base.items || []).map((kv, i) => (tr.items && tr.items[i] ? { k: tr.items[i].k || kv.k, v: tr.items[i].v || kv.v } : kv)),
      });
      case 'example': return Object.assign({}, base, { title: tr.title || base.title, body: tr.body || base.body });
      case 'code': return Object.assign({}, base, { caption: tr.caption !== undefined ? tr.caption : base.caption });
      default: return base;
    }
  }

  App.blocksHtml = function (blocks, translations) {
    return (blocks || []).map((b, bi) => {
      const tr = translations && translations[bi];
      b = mergeTranslatedBlock(b, tr);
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
          const label = T('callout.' + (b.variant || 'note'));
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
    { re: /^\/compare$/, render: () => (window.Visual ? window.Visual.renderCompare() : false) },
    { re: /^\/visual$/, render: () => (window.Visual ? window.Visual.renderIndex() : false) },
    { re: /^\/visual\/([a-z0-9-]+)$/, render: (m) => (window.Visual ? window.Visual.renderTracePage(m[1]) : false) },
    { re: /^\/solve\/([a-z0-9-]+)$/, render: (m) => (window.Visual ? window.Visual.renderSolve(m[1]) : false) },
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
    if (window.Visual && window.Visual.cleanup) window.Visual.cleanup();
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
        view().innerHTML = `<div class="card pad"><h2>${escT('error.somethingWrong')}</h2><p>${App.esc(err.message || String(err))}</p><a class="btn" href="#/">Back to home</a></div>`;
      }
      break;
    }
    if (!matched) {
      setActiveNav(path);
      view().innerHTML = `<div class="card pad center stack"><h2>${escT('error.notFound')}</h2><p class="muted">${escT('error.notFoundBody')}</p><a class="btn primary" href="#/">Go home</a></div>`;
    }
    if (window.L10N && window.L10N.localizePhrases) window.L10N.localizePhrases(document.getElementById('view'));
    const announcer = document.getElementById('sr-announcer');
    if (announcer) announcer.textContent = document.title;
    if (window.__aifxBooted) {
      const main = document.getElementById('view');
      if (main && main.focus) main.focus({ preventScroll: true });
    }
    window.__aifxBooted = true;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function setActiveNav(path) {
    let nav = 'home';
    if (path.startsWith('/learn')) nav = 'learn';
    else if (path.startsWith('/practice') || path.startsWith('/drill')) nav = 'practice';
    else if (path.startsWith('/exam')) nav = 'exam';
    else if (path.startsWith('/visual') || path.startsWith('/solve') || path.startsWith('/compare')) nav = 'visual';
    else if (path.startsWith('/cheatsheet')) nav = 'cheatsheet';
    $$('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === nav;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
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
      const tx = App.moduleText(m);
      return `<a class="module-card" href="#/learn/${m.meta.id}">
        <div class="row"><span class="num">${m.meta.number}</span><div class="grow"><h3>${App.esc(tx.title)}</h3></div></div>
        <p class="small muted" style="margin:8px 0 0">${App.esc(tx.blurb)}</p>
        <div class="meta">${App.statusChip(p)}<span class="pct">${p.answered}/${p.total} · ${p.percent}%</span></div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </a>`;
    }).join('');

    const examCards = App.data.exams.map((e) => {
      const best = bestByExam[e.def.id] || 0;
      return `<div class="card pad stack">
        <div class="row between"><div><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:800">${escT('home.sectionExams')}</div><h3 style="margin:2px 0 0">${App.esc(e.def.title)}</h3></div>${best ? `<span class="chip success">${escT('home.best')} ${best}%</span>` : `<span class="chip">${escT('exam.notAttempted')}</span>`}</div>
        <p class="small muted" style="margin:0">${App.esc(e.def.subtitle)}</p>
        <div class="row wrap tiny muted">${e.sections.map((s) => `<span class="chip">${App.esc(s.title.split('—')[0].trim())} · ${s.marks}</span>`).join('')}</div>
        <div class="row"><a class="btn primary sm grow" href="#/exam/${e.def.id}">${best ? escT('exam.retake') : escT('exam.startExam')}</a><a class="btn sm" href="#/learn">${escT('exam.revise')}</a></div>
      </div>`;
    }).join('');

    mount(`
      <section class="hero">
        <h1>${escT('home.heroTitle')}</h1>
        <p>${escT('home.heroText')}</p>
        <div class="hero-facts">
          <span class="fact">${escT('home.heroMarks', { min: App.data.course.exam.durationMinutes, marks: App.data.course.exam.totalMarks })}</span>
          <span class="fact">Closed book</span>
          <span class="fact">${escT('home.heroModules')}</span>
          <span class="fact">${App.data.questions.length} questions</span>
          <span class="fact">${escT('home.heroPapers')}</span>
        </div>
        <div class="hero-actions">
          <a class="btn primary" href="#/exam/paper-b">${App.icon('exam')} ${escT('home.startPaperB')}</a>
          <a class="btn ghost" href="#/learn">${App.icon('book')} ${escT('home.studyNotes')}</a>
          <a class="btn ghost" href="#/visual">${App.icon('target')} ${escT('home.visualGuides')}</a>
        </div>
      </section>

      <div class="stat-grid" style="margin-top:16px">
        <div class="stat"><div class="l">${escT('home.statAnswered')}</div><div class="k">${stats.answered}<span class="muted" style="font-size:1rem">/${stats.total}</span></div><div class="sub">${escT('home.uniqueQuestions')}</div></div>
        <div class="stat"><div class="l">${escT('home.statAccuracy')}</div><div class="k">${stats.accuracy}%</div><div class="sub">${stats.correct} ${escT('home.correctAnswers')}</div></div>
        <div class="stat"><div class="l">${escT('home.statMocks')}</div><div class="k">${stats.attempts}</div><div class="sub">${escT('home.best')} ${stats.best}%</div></div>
        <div class="stat"><div class="l">${escT('home.statChecklist')}</div><div class="k">${stats.checklist}<span class="muted" style="font-size:1rem">/${stats.checklistTotal}</span></div><div class="sub">${escT('home.checklistItems')}</div></div>
      </div>

      <div class="card pad stack" style="margin-top:16px">
        <div class="row between wrap">
          <div class="row">${App.ring(App.pct(stats.answered, stats.total), App.pct(stats.answered, stats.total) + '%')}
            <div><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:800">${escT('home.recTitle')}</div>
            <h3 style="margin:2px 0 2px">${escT(rec.titleKey, rec.params)}</h3>
            <p class="small muted" style="margin:0">${escT(rec.bodyKey, rec.params)}</p></div>
          </div>
          <a class="btn primary" href="${rec.href}">${escT(rec.labelKey, rec.params)} ${App.icon('arrow')}</a>
        </div>
      </div>

      <div class="section-title"><h2>${escT('home.sectionModules')}</h2><span class="chip">${mods.filter((m) => m.answered > 0).length}/12 ${escT('learn.started')}</span></div>
      <div class="module-grid">${moduleCards}</div>

      <div class="section-title"><h2>${escT('home.sectionExams')}</h2><span class="chip">120 min</span></div>
      <div class="module-grid">${examCards}</div>

      <div class="section-title"><h2>${escT('home.sectionTools')}</h2></div>
      <div class="module-grid">
        <a class="module-card" href="#/visual"><div class="row"><span class="num">▶</span><div class="grow"><h3>${escT('home.visualTitle')}</h3></div></div><p class="small muted" style="margin:8px 0 0">${escT('home.visualBody')}</p></a>
        <a class="module-card" href="#/drill/mixed/20"><div class="row"><span class="num">20</span><div class="grow"><h3>${escT('home.quickMixed')}</h3></div></div><p class="small muted" style="margin:8px 0 0">${escT('home.quickMixedBody')}</p></a>
        <a class="module-card" href="#/drill/weak/20"><div class="row"><span class="num">!</span><div class="grow"><h3>${escT('home.weakDrill')}</h3></div></div><p class="small muted" style="margin:8px 0 0">${escT('home.weakDrillBody')}</p></a>
        <a class="module-card" href="#/drill/mistakes/20"><div class="row"><span class="num">↺</span><div class="grow"><h3>${escT('home.mistakeReplay')}</h3></div></div><p class="small muted" style="margin:8px 0 0">${escT('home.mistakeReplayBody')}</p></a>
        <a class="module-card" href="#/cheatsheet"><div class="row"><span class="num">≡</span><div class="grow"><h3>${escT('home.cheatSheet')}</h3></div></div><p class="small muted" style="margin:8px 0 0">${escT('home.cheatSheetBody')}</p></a>
      </div>

      <div class="section-title"><h2>${escT('home.sectionAbout')}</h2></div>
      <div class="card pad stack">
        <p class="small muted" style="margin:0">${escT('home.about')} <a href="#/about">${escT('home.aboutLink')}</a></p>
      </div>
    `);
  }

  /* ---------------------------------------------------------- views: learn */
  async function viewLearn() {
    pageTitle(T('learn.title'));
    const cards = App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      const tx = App.moduleText(m);
      const mins = Math.max(6, (tx.sections || []).length * 4);
      return `<a class="module-card" href="#/learn/${m.meta.id}" data-search="${App.esc((tx.title + ' ' + tx.blurb + ' ' + (m.data.examCoverage || []).join(' ')).toLowerCase())}">
        <div class="row"><span class="num">${m.meta.number}</span><div class="grow"><h3>${App.esc(tx.title)}</h3></div></div>
        <p class="small muted" style="margin:8px 0 0">${App.esc(tx.blurb)}</p>
        <div class="row wrap tiny muted" style="margin-top:8px">${(m.data.examCoverage || []).slice(0, 3).map((c) => `<span class="chip">${App.esc(c)}</span>`).join('')}<span class="chip">~${mins} ${escT('learn.minRead')}</span></div>
        <div class="meta">${App.statusChip(p)}<span class="pct">${p.answered}/${p.total} ${escT('learn.answered')}</span></div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </a>`;
    }).join('');

    mount(`
      ${header(T('learn.title'), T('learn.subtitle'))}
      <div class="card pad" style="margin-bottom:16px">
        <label class="row" style="gap:10px">${App.icon('search')}<input id="learn-search" type="search" placeholder="${escT('learn.searchPlaceholder')}" style="flex:1;min-height:44px;border:1.5px solid var(--border-strong);border-radius:12px;padding:8px 12px;background:var(--card);color:var(--text);font-size:.95rem"></label>
        <p class="tiny muted" style="margin:8px 0 0" id="learn-count">${App.data.modules.length} ${escT('learn.modules')}</p>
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
      count.textContent = `${shown} ${escT('learn.modules')}`;
    });
  }

  /* ---------------------------------------------------------- views: module */
  async function viewModule(match) {
    const mid = match[1];
    const entry = App.data.modulesById.get(mid);
    if (!entry) return false;
    const { meta, data } = entry;
    const tx = App.moduleText(entry);
    App.store.lastModule = mid;
    App.save();
    pageTitle(tx.shortTitle || tx.title);
    const p = App.moduleProgress(mid);
    const qCount = (App.data.byModule.get(mid) || []).length;
    const concepts = (App.data.visualConcepts && App.data.visualConcepts.cards) || [];
    const hasVisual = !!(window.Visual && (window.Visual.hasForModule(mid) || concepts.some((c) => (c.modules || []).includes(mid))));

    const sectionChips = (tx.sections || []).map((s, i) =>
      `<button class="chip" data-scroll="sec-${App.esc(s.id)}">${i + 1}. ${App.esc(s.heading)}</button>`).join('');

    mount(`
      <div class="crumbs"><a href="#/learn">${escT('nav.learn')}</a> ${App.icon('arrow', 'ic')} <span>${escT('module.label')} ${meta.number}</span></div>
      <div class="module-head stack">
        <div class="eyebrow">${escT('module.label')} ${meta.number} · ${qCount} ${escT('module.questions')} · ~${Math.max(6, (tx.sections || []).length * 4)} ${escT('learn.minRead')}</div>
        <h1 style="margin:0">${App.esc(tx.title)}</h1>
        <p class="muted" style="margin:0">${App.inline(tx.summary)}</p>
        <div class="row wrap tiny">${(data.examCoverage || []).map((c) => `<span class="chip accent">${App.esc(c)}</span>`).join('')}${App.statusChip(p)}<span class="chip">${escT('module.accuracy')} ${p.accuracy}%</span></div>
        <div class="row wrap">
          <a class="btn primary sm" href="#/drill/${mid}">${App.icon('target')} ${escT('module.drill')} ${qCount} ${escT('module.questions')}</a>
          <a class="btn sm" href="#/drill/${mid}/5">${escT('module.quick5')}</a>
        </div>
      </div>

      <div class="tabs" role="tablist">
        <button data-tab="notes" id="tab-notes" class="active" role="tab" aria-selected="true" aria-controls="module-tab">${escT('module.notes')}</button>
        <button data-tab="practice" id="tab-practice" role="tab" aria-selected="false" aria-controls="module-tab">${escT('module.practice')} (${qCount})</button>
        ${hasVisual ? `<button data-tab="visualize" id="tab-visualize" role="tab" aria-selected="false" aria-controls="module-tab">${escT('module.visualize')}</button>` : ''}
        <button data-tab="checklist" id="tab-checklist" role="tab" aria-selected="false" aria-controls="module-tab">${escT('module.checklist')} (${tx.checklist.length})</button>
      </div>
      <div id="module-tab" role="tabpanel" aria-labelledby="tab-notes"></div>
    `);

    const tabEl = $('#module-tab');
    const defs = App.noteDefinitions(mid) || data.definitions || [];
    const formsTr = App.noteFormulas(mid);
    const notesHtml = `
      <div class="row wrap" style="margin-bottom:14px">${sectionChips}</div>
      ${(tx.sections || []).map((s, i) => `<section class="note-section" id="sec-${App.esc(s.id)}">
        <h2><span class="sidx">${i + 1}</span>${App.esc(s.heading)}</h2>
        <div class="blocks">${App.blocksHtml(s.blocks, App.noteBlocks(mid, i))}</div>
      </section>`).join('')}
      <div class="section-title"><h2>${escT('module.definitions')}</h2></div>
      <div class="card pad"><div class="definitions gk">${defs.map((d) => `<div><div class="dk">${App.esc(d.term)}</div><div class="small muted">${App.inline(d.definition)}</div></div>`).join('')}</div></div>
      <div class="section-title"><h2>${escT('module.formulas')}</h2></div>
      <div class="card pad stack">${(data.formulas || []).map((f, fi) => { const tr = formsTr && formsTr[fi]; const nm = (tr && tr.name) || f.name; const wh = (tr && tr.when) || f.when; return `<div><div class="row between wrap"><strong>${App.esc(nm)}</strong></div><div class="formula">${App.inline(f.text)}</div>${wh ? `<p class="tiny muted" style="margin:0">${App.inline(wh)}</p>` : ''}</div>`; }).join('')}</div>
      <div class="section-title"><h2>${escT('module.examTips')}</h2></div>
      <div class="card pad"><ul class="small" style="margin:0;padding-left:20px">${(tx.examTips || []).map((t) => `<li>${App.inline(t)}</li>`).join('')}</ul></div>
      <div class="section-title"><h2>${escT('module.traps')}</h2></div>
      <div class="card pad"><ul class="small" style="margin:0;padding-left:20px">${(tx.commonTraps || []).map((t) => `<li>${App.inline(t)}</li>`).join('')}</ul></div>
      <div class="row" style="margin-top:18px"><a class="btn primary" href="#/drill/${mid}">${escT('module.drillNow')} ${App.icon('arrow')}</a></div>
    `;

    const practiceHtml = (() => {
      const qs = App.data.byModule.get(mid) || [];
      if (!qs.length) return `<p class="muted">${escT('practice.noQuestionsLoaded')}</p>`;
      return `<div class="card pad stack" style="margin-bottom:14px"><div class="row between wrap"><div><h3 style="margin:0">${escT('module.practice')}</h3><p class="small muted" style="margin:2px 0 0">${escT('practice.subtitle')}</p></div><a class="btn primary sm" href="#/drill/${mid}">${escT('module.drill')}</a></div></div>
        ${qs.map((q, i) => {
        const a = App.store.answers[q.id];
        const tr = window.Visual ? window.Visual.traceButtonHtml(q.id) : '';
        return `<div class="card pad" style="margin-bottom:10px">
          <div class="row between wrap">
            <div class="row" style="gap:8px"><span class="chip accent">Q${i + 1}</span><span class="chip">${App.typeLabel(q.type)}</span><span class="chip">${q.marks} ${q.marks === 1 ? escT('common.marksOne') : escT('common.marks')}</span>${App.esc(q.source) ? `<span class="chip">${App.esc(q.source)}</span>` : ''}</div>
            ${a ? (a.correct ? `<span class="chip success">${escT('quiz.correct')}</span>` : `<span class="chip danger">${escT('quiz.incorrect')}</span>`) : ''}
          </div>
          <p class="small" style="margin:8px 0 ${tr ? '8px' : '0'}">${App.inline(q.prompt.length > 160 ? q.prompt.slice(0, 160) + '…' : q.prompt)}</p>
          ${tr ? `<div class="row">${tr}</div>` : ''}
        </div>`;
      }).join('')}`;
    })();

    const checklistHtml = (() => {
      const items = tx.checklist || [];
      return `<div class="card pad stack"><div><h3 style="margin:0">${escT('module.checklist')}</h3><p class="small muted" style="margin:2px 0 0">${escT('home.statChecklist')}</p></div>
        <div class="checklist">${items.map((c, i) => {
        const key = `${mid}:${i}`;
        const done = !!App.store.checklist[key];
        return `<label class="check ${done ? 'done' : ''}"><input type="checkbox" data-check="${App.esc(key)}" ${done ? 'checked' : ''}><span>${App.inline(c)}</span></label>`;
      }).join('')}</div></div>`;
    })();

    const visualizeHtml = window.Visual ? window.Visual.moduleTabHtml(mid) : '';

    const renderTab = (tab) => {
      tabEl.innerHTML = tab === 'notes' ? notesHtml : tab === 'practice' ? practiceHtml : tab === 'visualize' ? visualizeHtml : checklistHtml;
      $$('.tabs button').forEach((b) => {
        const on = b.dataset.tab === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
      });
      tabEl.setAttribute('aria-labelledby', 'tab-' + tab);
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
    $('.tabs').addEventListener('keydown', (e) => {
      const tabs = $$('.tabs button');
      const idx = tabs.findIndex((b) => b.classList.contains('active'));
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      let next = idx;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      tabs[next].focus();
      renderTab(tabs[next].dataset.tab);
    });
    renderTab('notes');
  }

  /* ---------------------------------------------------------- views: practice */
  async function viewPractice() {
    pageTitle(T('practice.title'));
    const stats = App.overallStats();
    const mistakeCount = App.mistakeQuestions().length;
    const moduleCards = App.data.modules.map((m) => {
      const p = App.moduleProgress(m.meta.id);
      return `<div class="card pad" style="margin-bottom:10px">
        <div class="row between wrap">
          <div><strong>${m.meta.number}. ${App.esc(App.moduleText(m).shortTitle)}</strong>
          <div class="tiny muted">${p.answered}/${p.total} answered · accuracy ${p.accuracy}%</div></div>
          <div class="row"><a class="btn sm" href="#/drill/${m.meta.id}/5">Quick 5</a><a class="btn sm primary" href="#/drill/${m.meta.id}">${escT('module.drillAll', { n: p.total })}</a></div>
        </div>
        <div style="margin-top:8px">${App.progressbar(p.percent)}</div>
      </div>`;
    }).join('');

    mount(`
      ${header(T('practice.title'), T('practice.subtitle'))}
      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="l">${escT('practice.questionsLabel')}</div><div class="k">${stats.total}</div><div class="sub">${stats.answered} ${escT('practice.attemptedLabel')}</div></div>
        <div class="stat"><div class="l">Accuracy</div><div class="k">${stats.accuracy}%</div><div class="sub">${stats.correct} correct</div></div>
        <div class="stat"><div class="l">${escT('practice.mistakesLabel')}</div><div class="k">${mistakeCount}</div><div class="sub">${escT('practice.lastWrong')}</div></div>
        <div class="stat"><div class="l">${escT('practice.checksLabel')}</div><div class="k">${stats.checklist}</div><div class="sub">${escT('home.checklistItems')}</div></div>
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
    pageTitle(`${escT('module.drill')} · ${App.moduleText(entry).shortTitle}`);
    if (!window.Quiz) return false;
    window.Quiz.startPractice({ questions: qs, title: `${entry.meta.number}. ${App.moduleText(entry).shortTitle}`, backHash: '#/learn/' + mid, mode: 'practice', sessionLabel: T('practice.moduleDrill') });
    return true;
  }

  async function viewDrillSpecial(match) {
    const kind = match[1];
    const n = Math.max(1, Math.min(50, Number(match[2]) || 20));
    let title = '';
    let backHash = '#/practice';
    let pool = [];
    if (kind === 'mixed') {
      title = T('practice.mixedQuiz');
      pool = shuffled(App.data.questions);
    } else if (kind === 'weak') {
      const weak = App.topicStats().filter((m) => m.answered > 0).sort((a, b) => a.accuracy - b.accuracy);
      const ids = (weak.length ? weak.slice(0, 3) : App.topicStats().slice(0, 2)).map((m) => m.id);
      pool = shuffled(App.data.questions.filter((q) => ids.includes(q.module)));
      title = T('practice.weakDrill');
      backHash = '#/progress';
    } else {
      title = T('practice.mistakeReplay');
      pool = shuffled(App.mistakeQuestions());
      backHash = '#/practice';
      if (!pool.length) {
        mount(`${header(T('practice.mistakeReplay'))}<div class="card pad stack"><p class="muted" style="margin:0">${escT('practice.noMistakes')}</p><a class="btn primary" href="#/practice">${escT('practice.goToPractice')}</a></div>`);
        return true;
      }
    }
    if (!pool.length) {
      mount(`${header(title)}<div class="card pad stack"><p class="muted" style="margin:0">${escT('practice.noQuestions')}</p><a class="btn primary" href="#/practice">${escT('practice.goToPractice')}</a></div>`);
      return true;
    }
    pageTitle(title);
    window.Quiz.startPractice({ questions: pool.slice(0, n), title, backHash, mode: 'practice', sessionLabel: title });
    return true;
  }

  /* ---------------------------------------------------------- views: solve single question */
  async function viewSolve(match) {
    if (!window.Visual) return false;
    return window.Visual.renderSolve(match[1]);
  }

  /* ---------------------------------------------------------- views: exams */
  async function viewExams() {
    pageTitle(T('exam.title'));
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
      ${header(T('exam.title'), T('exam.subtitle'))}
      <div class="card pad stack" style="margin-bottom:16px">
        <h3 style="margin:0">${escT('exam.rules')}</h3>
        <div class="gk">
          <div class="kv-row"><b>${escT('exam.time')}</b><span>${escT('exam.timeBody')}</span></div>
          <div class="kv-row"><b>${escT('exam.closedBook')}</b><span>${escT('exam.closedBookBody')}</span></div>
          <div class="kv-row"><b>${escT('exam.marking')}</b><span>${escT('exam.markingBody')}</span></div>
          <div class="kv-row"><b>${escT('exam.navigation')}</b><span>${escT('exam.navigationBody')}</span></div>
        </div>
      </div>
      <div class="stack">${cards}</div>
      <div class="section-title"><h2>${escT('exam.attemptHistory')}</h2></div>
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
      <div class="crumbs"><a href="#/exam">${escT('exam.title')}</a> ${App.icon('arrow', 'ic')} <span>${App.esc(exam.def.title)}</span></div>
      <div class="module-head stack">
        <div class="eyebrow">${escT('exam.eyebrow', { minutes: exam.def.durationMinutes, marks: exam.marks })}</div>
        <h1 style="margin:0">${App.esc(exam.def.title)}</h1>
        <p class="muted" style="margin:0">${App.esc(exam.def.subtitle)}</p>
        ${best ? `<div class="row"><span class="chip success">${escT('exam.bestScore')}: ${best}%</span><span class="chip">${attempts.length} ${escT('exam.attempts')}</span></div>` : ''}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Section</th><th>Questions</th><th>Marks</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="callout exam"><div class="ct">${escT('exam.beforeStart')}</div><p>${escT('exam.beforeStartBody')}</p></div>
        <div class="row wrap"><button class="btn primary" id="start-exam">${App.icon('clock')} ${escT('exam.startTimed', { n: exam.def.durationMinutes })}</button><a class="btn" href="#/exam">${escT('exam.backToExams')}</a></div>
      </div>
    `);
    $('#start-exam').addEventListener('click', () => {
      if (window.Quiz) window.Quiz.startExam(exam);
    });
    return true;
  }

  function mergeCheatsheet(en, es) {
    if (!es) return en;
    return {
      title: es.title || en.title,
      sections: (en.sections || []).map((sec, si) => {
        const tSec = (es.sections || [])[si] || {};
        return Object.assign({}, sec, {
          title: tSec.title || sec.title,
          cards: (sec.cards || []).map((c, ci) => Object.assign({}, c, ((tSec.cards || [])[ci] || {}))),
        });
      }),
      methodTable: Object.assign({}, en.methodTable, es.methodTable || {}),
      examPlan: (en.examPlan || []).map((p, i) => Object.assign({}, p, { action: ((es.examPlan || [])[i] || {}).action || p.action })),
    };
  }

  /* ---------------------------------------------------------- views: cheatsheet */
  async function viewCheatsheet() {
    pageTitle(T('sheet.title'));
    const sheet = mergeCheatsheet(App.data.cheatsheet, L10N.lang === 'es' ? App.data.cheatsheetEs : null);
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

    const plan = sheet.examPlan ? `<div class="section-title" id="sheet-plan"><h2>${escT('sheet.planTitle')}</h2></div>
      <div class="card pad"><ul class="timeline">${sheet.examPlan.map((p) => `<li><span class="t">${App.esc(p.time)}</span><span>${App.inline(p.action)}</span></li>`).join('')}</ul></div>` : '';

    const nav = (sheet.sections || []).map((s) => `<button class="chip" data-go="sheet-${App.esc(s.id)}">${App.esc(s.title)}</button>`).join('');

    mount(`
      ${header(T('sheet.title'), T('sheet.subtitle'))}
      <div class="row wrap" style="margin-bottom:10px">${nav}<button class="chip" id="print-sheet">🖨 ${escT('sheet.print')}</button></div>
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
    pageTitle(T('progress.title'));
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
    </div>`).join('') : `<p class="small muted" style="margin:0">${escT('progress.nothingAnswered')}</p>`;

    const mistakeRows = mistakes.length ? mistakes.map((q) => `<div class="topic-row">
      <div><span class="small">${App.inline(q.prompt.slice(0, 110))}${q.prompt.length > 110 ? '…' : ''}</span><div class="tiny muted">${App.esc(q.topic)} · ${q.marks} marks</div></div>
      <a class="btn sm" href="#/drill/${q.module}/5">${escT('progress.practise')}</a>
    </div>`).join('') : '<p class="small muted" style="margin:0">No mistakes saved. Keep it that way.</p>';

    const attemptRows = attempts.length ? attempts.slice(0, 10).map((a) => `<div class="attempt">
      <span class="badge-lg ${a.percent >= 70 ? 'ok' : a.percent >= 50 ? 'mid' : 'bad'}">${a.percent}%</span>
      <div class="grow"><strong>${App.esc(a.examTitle || a.examId)}</strong><div class="tiny muted">${App.clock(a.ts)} · ${a.score}/${a.total} marks · ${App.duration(a.durationSec || 0)}</div></div>
    </div>`).join('') : `<p class="small muted" style="margin:0">${escT('progress.noMocks')} <a href="#/exam">${escT('progress.takeOne')}</a></p>`;

    mount(`
      ${header(T('progress.title'), T('progress.subtitle'))}
      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="l">Questions</div><div class="k">${stats.answered}<span class="muted" style="font-size:1rem">/${stats.total}</span></div><div class="sub">${escT('progress.coverage', { n: App.pct(stats.answered, stats.total) })}</div></div>
        <div class="stat"><div class="l">Accuracy</div><div class="k">${stats.accuracy}%</div><div class="sub">${escT('progress.overAttempts', { n: stats.answered })}</div></div>
        <div class="stat"><div class="l">Mocks taken</div><div class="k">${stats.attempts}</div><div class="sub">${escT('progress.best', { n: stats.best })}</div></div>
        <div class="stat"><div class="l">Checklist</div><div class="k">${stats.checklist}</div><div class="sub">${escT('progress.selfChecks', { n: stats.checklistTotal })}</div></div>
      </div>

      <div class="section-title"><h2>${escT('progress.mastery')}</h2></div>
      <div class="card pad">${moduleRows}</div>

      <div class="section-title"><h2>${escT('progress.mistakesTitle')}</h2><a class="btn sm" href="#/drill/mistakes/20">${escT('progress.drillMistakes')}</a></div>
      <div class="card pad">${mistakeRows}</div>

      <div class="section-title"><h2>${escT('progress.recent')}</h2></div>
      <div class="card pad">${recentRows}</div>

      <div class="section-title"><h2>${escT('progress.attemptsTitle')}</h2></div>
      <div class="card pad">${attemptRows}</div>

      <div class="section-title"><h2>${escT('progress.reset')}</h2></div>
      <div class="card pad row between wrap"><p class="small muted" style="margin:0">${escT('progress.resetBody')}</p><button class="btn sm" id="reset-progress">${escT('progress.reset')}</button></div>
    `);

    $('#reset-progress').addEventListener('click', async () => {
      const ok = await App.confirm(T('progress.resetTitle'), T('progress.resetBody'), { ok: T('progress.resetOk'), danger: true, cancel: T('progress.resetCancel') });
      if (!ok) return;
      App.store.answers = {};
      App.store.attempts = [];
      App.store.checklist = {};
      App.store.bookmarks = {};
      App.save();
      App.toast(T('progress.resetToast'));
      renderRoute();
    });
  }

  /* ---------------------------------------------------------- views: about */
  async function viewAbout() {
    pageTitle(T('about.title'));
    mount(`
      ${header(T('about.title'), T('about.subtitle'))}
      <div class="card pad stack">
        <h3>${escT('about.whatInside')}</h3>
        <ul class="small" style="margin:0;padding-left:20px">
          <li><strong>${escT('about.modulesLabel')}</strong> — ${escT('about.modulesBody')}</li>
          <li><strong>${escT('about.questionsLabel', { n: App.data.questions.length })}</strong> — ${escT('about.questionsBody')}</li>
          <li><strong>${escT('about.visualLabel')}</strong> — ${escT('about.visualBody')}</li>
          <li><strong>${escT('about.examsLabel')}</strong> — ${escT('about.examsBody')}</li>
          <li><strong>${escT('about.sheetLabel')}</strong> — ${escT('about.sheetBody')}</li>
        </ul>
        <h3>${escT('about.howTo')}</h3>
        <div class="gk">
          <div class="kv-row"><b>1. ${escT('about.stepLearn')}</b><span>${escT('about.stepLearnBody')}</span></div>
          <div class="kv-row"><b>2. ${escT('about.stepDrill')}</b><span>${escT('about.stepDrillBody')}</span></div>
          <div class="kv-row"><b>3. ${escT('about.stepReplay')}</b><span>${escT('about.stepReplayBody')}</span></div>
          <div class="kv-row"><b>4. ${escT('about.stepSimulate')}</b><span>${escT('about.stepSimulateBody')}</span></div>
        </div>
        <h3>${escT('about.format')}</h3>
        <p class="small muted" style="margin:0">${escT('about.formatBody', { minutes: App.data.course.exam.durationMinutes, marks: App.data.course.exam.totalMarks, caseStudy: App.data.course.exam.caseStudy })}</p>
        <h3>${escT('about.disclaimer')}</h3>
        <p class="small muted" style="margin:0">${escT('about.disclaimerBody')}</p>
      </div>
      <div class="card pad stack" style="margin-top:14px">
        <h3 style="margin:0">${escT('about.offlineTitle')}</h3>
        <p class="small muted" style="margin:0">${escT('about.offlineBody')}</p>
        <p class="small muted" style="margin:0">${escT('about.installNote')}</p>
        <div class="row"><button class="btn primary" id="install-app" hidden>${escT('offline.install')}</button></div>
      </div>
      <div class="row" style="margin-top:16px"><a class="btn" href="#/">${escT('about.backHome')}</a></div>
    `);
    updateInstallUI();
  }

  /* ---------------------------------------------------------- boot */
  function showLoadError(err) {
    console.error(err);
    mount(`<div class="card pad stack">
      <h2 style="margin:0">${escT('error.loadFailed')}</h2>
      <p class="muted" style="margin:0">The page needs to be served over HTTP (for example GitHub Pages, or a local server). Opening <code>index.html</code> directly from disk blocks the data files.</p>
      <p class="small muted" style="margin:0">Local preview: run <code>python -m http.server 8000</code> in the repo folder, then open <code>http://localhost:8000</code>.</p>
      <p class="tiny muted" style="margin:0">${App.esc(err.message || String(err))}</p>
      <button class="btn primary" onclick="location.reload()">${escT('error.tryAgain')}</button>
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

  /** Apply the current language to the static shell (nav, buttons, banner). */
  function applyI18n() {
    if (window.L10N) window.L10N.applyToDom(document);
    document.documentElement.lang = window.L10N ? window.L10N.lang : 'en';
    const offlineBanner = document.getElementById('offline-banner');
    if (offlineBanner && !offlineBanner.hidden) offlineBanner.textContent = T('offline.banner');
    const installBtn2 = document.getElementById('install-app');
    if (installBtn2) installBtn2.textContent = T('offline.install');
    const btn = document.getElementById('lang-toggle');
    if (btn) {
      btn.textContent = window.L10N && window.L10N.lang === 'es' ? 'ES' : 'EN';
      btn.title = T('lang.switchTo');
      btn.setAttribute('aria-label', T('lang.switchTo'));
    }
    const note = document.getElementById('lang-note');
    if (note) {
      if (window.L10N && window.L10N.lang === 'es') { note.textContent = T('lang.note'); note.hidden = false; }
      else { note.hidden = true; }
    }
  }
  App.applyI18n = applyI18n;

  function bindSkipLink() {
    const skip = document.querySelector('.skip-link');
    if (!skip) return;
    skip.addEventListener('click', (e) => {
      e.preventDefault();
      const main = document.getElementById('view');
      if (!main) return;
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start' });
    });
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
    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.addEventListener('click', () => {
      if (window.Quiz && window.Quiz.isRunning && window.Quiz.isRunning()) { App.toast(T('quiz.examInProgress')); return; }
      if (!window.L10N) return;
      window.L10N.setLang(window.L10N.lang === 'es' ? 'en' : 'es');
      App.store.lang = window.L10N.lang;
      App.save();
      applyI18n();
      renderRoute();
    });
  }

  let deferredInstallPrompt = null;
  function updateInstallUI() {
    const b = document.getElementById('install-app');
    if (b) b.hidden = !deferredInstallPrompt;
  }
  function updateOnlineUI() {
    if (window.__aifxForceOffline) { const banner = document.getElementById('offline-banner'); if (banner) { banner.hidden = false; banner.textContent = T('offline.banner'); } return; }
    const banner = document.getElementById('offline-banner');
    if (!banner) return;
    const offline = navigator.onLine === false;
    banner.hidden = !offline;
    if (offline) banner.textContent = T('offline.banner');
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; updateInstallUI(); });
  window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; updateInstallUI(); });
  window.addEventListener('online', updateOnlineUI);
  window.addEventListener('offline', updateOnlineUI);
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('#install-app') : null;
    if (!btn || !deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(() => { deferredInstallPrompt = null; updateInstallUI(); }).catch(() => {});
  });
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker registration failed', err));
  }
  App.updateOnlineUI = updateOnlineUI;

  function boot() {
    if (window.L10N) window.L10N.init(App.store.lang || 'en');
    bindShell();
    bindSkipLink();
    applyI18n();
    updateOnlineUI();
    registerServiceWorker();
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
