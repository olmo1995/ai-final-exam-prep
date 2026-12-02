/* ============================================================
   AI Final Exam — Study Hub · quiz.js
   Practice drills + full timed mock exams + auto-grading.
   Depends on window.App (assets/app.js) for data and helpers.
   ============================================================ */
(function () {
  'use strict';

  const App = window.App;
  const T = (k, p) => (window.L10N ? window.L10N.t(k, p) : k);
  const Quiz = (window.Quiz = {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const view = () => document.getElementById('view');

  let runtime = null;
  let hooks = {};
  Quiz.setHooks = (h) => { hooks = h || {}; };

  const shuffled = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------------------------------------------------------- given + grading */
  function defaultGiven(q) {
    switch (q.type) {
      case 'mcq': return { choice: null };
      case 'tf': return { value: null };
      case 'numeric': return { fields: {}, conclusion: null };
      case 'code-output': return { lines: (q.expected || []).map(() => '') };
      case 'order': return { order: [] };
      case 'short': return { text: '', rubric: [], revealed: false };
      default: return {};
    }
  }

  function normalizeLine(s) {
    return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function lineMatches(given, expected) {
    const g = normalizeLine(given);
    const e = normalizeLine(expected);
    if (g === e) return true;
    if (!g) return false;
    const gn = App.parseNum(g);
    const en = App.parseNum(e);
    if (gn !== null && en !== null) return Math.abs(gn - en) < 1e-9;
    return false;
  }

  function grade(q, given) {
    const elements = [];
    const push = (ok) => elements.push(!!ok);
    if (q.type === 'mcq') push(given.choice === q.answer);
    if (q.type === 'tf') push(given.value === q.answer);
    if (q.type === 'numeric') {
      (q.fields || []).forEach((f) => {
        const val = App.parseNum(given.fields ? given.fields[f.id] : null);
        const tol = f.tolerance == null ? 0.01 : f.tolerance;
        push(val !== null && Math.abs(val - f.answer) <= tol + 1e-12);
      });
      if (q.conclusion) push(given.conclusion === q.conclusion.answer);
    }
    if (q.type === 'code-output') {
      (q.expected || []).forEach((exp, i) => push(lineMatches(given.lines ? given.lines[i] : '', exp)));
    }
    if (q.type === 'order') {
      const order = given.order || [];
      push(order.length === q.items.length && order.every((v, i) => v === i));
    }
    if (q.type === 'short') {
      return { auto: false, elements: [], total: 0, correct: 0, score: 0, correctAll: false };
    }
    const total = elements.length;
    const correct = elements.filter(Boolean).length;
    return {
      auto: true, elements, total, correct,
      score: total ? correct / total : 0,
      correctAll: total > 0 && correct === total,
      partial: correct > 0 && correct < total,
    };
  }

  function hasAnswer(q, given) {
    if (!given) return false;
    switch (q.type) {
      case 'mcq': return !!given.choice;
      case 'tf': return given.value === true || given.value === false;
      case 'numeric':
        return Object.values(given.fields || {}).some((v) => String(v).trim() !== '') || !!given.conclusion;
      case 'code-output': return (given.lines || []).some((l) => String(l).trim() !== '');
      case 'order': return (given.order || []).length > 0;
      case 'short': return String(given.text || '').trim() !== '';
      default: return false;
    }
  }

  /* ---------------------------------------------------------- answer text */
  function choiceText(q, id) {
    const c = (q.choices || q.conclusion && q.conclusion.choices || []).find((x) => x.id === id);
    return c ? c.text : id;
  }

  function givenText(q, given) {
    if (!hasAnswer(q, given)) return T('quiz.noAnswer');
    switch (q.type) {
      case 'mcq': return `${given.choice}. ${choiceText(q, given.choice)}`;
      case 'tf': return given.value ? 'True' : 'False';
      case 'numeric': {
        const parts = (q.fields || []).map((f) => {
          const v = given.fields[f.id];
          return `${f.label}: ${String(v || '').trim() || '—'}`;
        });
        if (q.conclusion) parts.push(`${q.conclusion.prompt} → ${given.conclusion ? given.conclusion + '. ' + choiceText(q.conclusion, given.conclusion) : '—'}`);
        return parts.join(' · ');
      }
      case 'code-output': return (given.lines || []).map((l, i) => `line ${i + 1}: ${String(l).trim() || '—'}`).join(' · ');
      case 'order': return (given.order || []).map((orig) => q.items[orig]).join(' → ');
      case 'short': return String(given.text || '').trim();
      default: return '';
    }
  }

  function correctText(q) {
    switch (q.type) {
      case 'mcq': return `${q.answer}. ${choiceText(q, q.answer)}`;
      case 'tf': return q.answer ? 'True' : 'False';
      case 'numeric': {
        const parts = (q.fields || []).map((f) => `${f.label}: ${App.fmtNum(f.answer)}`);
        if (q.conclusion) parts.push(`${q.conclusion.prompt} → ${q.conclusion.answer}. ${choiceText(q.conclusion, q.conclusion.answer)}`);
        return parts.join(' · ');
      }
      case 'code-output': return (q.expected || []).map((e, i) => `line ${i + 1}: ${e}`).join(' · ');
      case 'order': return (q.items || []).join(' → ');
      case 'short': return q.modelAnswer || '';
      default: return '';
    }
  }

  function choiceClass(c, q, given, result) {
    let cls = 'choice';
    const sel = given.choice === c.id;
    if (sel) cls += ' sel';
    if (result) {
      if (c.id === q.answer) cls += ' correct';
      else if (sel) cls += ' wrong';
    }
    return cls;
  }

  function conclusionClass(c, q, given, result) {
    let cls = 'choice';
    const sel = given.conclusion === c.id;
    if (sel) cls += ' sel';
    if (result) {
      if (c.id === q.conclusion.answer) cls += ' correct';
      else if (sel) cls += ' wrong';
    }
    return cls;
  }

  /* ---------------------------------------------------------- question markup */
  function questionHtml(q, given, result, opts = {}) {
    const checked = !!result;
    const locked = checked || opts.locked;
    let body = '';

    if (q.code) {
      body += `<pre class="code"><code>${App.esc(q.code)}</code></pre>`;
    }

    if (q.type === 'mcq') {
      body += `<div class="choices">${(q.choices || []).map((c) =>
        `<button type="button" class="${choiceClass(c, q, given, result)}" data-choice="${App.esc(c.id)}" ${locked ? 'disabled' : ''}>
          <span class="letter">${App.esc(c.id)}</span><span>${App.inline(c.text)}</span></button>`).join('')}</div>`;
    }

    if (q.type === 'tf') {
      body += `<div class="tf">
        ${[{ v: true, l: 'True' }, { v: false, l: 'False' }].map((o) => {
        let cls = 'choice' + (given.value === o.v ? ' sel' : '');
        if (result) {
          if (o.v === q.answer) cls += ' correct';
          else if (given.value === o.v) cls += ' wrong';
        }
        return `<button type="button" class="${cls}" data-tf="${o.v}" ${locked ? 'disabled' : ''}><span>${o.l}</span></button>`;
      }).join('')}</div>`;
    }

    if (q.type === 'numeric') {
      body += `<div class="num-fields">${(q.fields || []).map((f, i) => {
        const val = given.fields ? given.fields[f.id] : '';
        const ok = result && result.elements[i];
        const cls = result ? (ok ? 'ok' : 'bad') : '';
        return `<div class="num-field"><label for="f-${App.esc(f.id)}">${App.inline(f.label)}</label>
          <input id="f-${App.esc(f.id)}" inputmode="decimal" autocomplete="off" data-field="${App.esc(f.id)}" value="${App.esc(val == null ? '' : val)}" class="${cls}" ${locked ? 'disabled' : ''}>
          ${result && !ok ? `<span class="tiny muted">${T('quiz.correctAnswer')}: ${App.fmtNum(f.answer)}</span>` : ''}
        </div>`;
      }).join('')}</div>`;
      if (q.conclusion) {
        const off = (q.fields || []).length;
        body += `<div class="conclusion"><p style="font-weight:650;margin:0 0 8px">${App.inline(q.conclusion.prompt)}</p>
          <div class="choices">${(q.conclusion.choices || []).map((c) =>
          `<button type="button" class="${conclusionClass(c, q, given, result && { elements: [result.elements[off]] })}" data-concl="${App.esc(c.id)}" ${locked ? 'disabled' : ''}>
            <span class="letter">${App.esc(c.id)}</span><span>${App.inline(c.text)}</span></button>`).join('')}</div></div>`;
      }
    }

    if (q.type === 'code-output') {
      body += `<p class="small muted" style="margin:0 0 8px">${T('quiz.codeOutputHint')}</p>
        <div class="code-input">${(q.expected || []).map((_, i) => {
        const ok = result && result.elements[i];
        const cls = result ? (ok ? 'ok' : 'bad') : '';
        return `<input inputmode="text" autocomplete="off" data-line="${i}" placeholder="${T('quiz.outputLine', { n: i + 1 })}" value="${App.esc(given.lines ? given.lines[i] : '')}" class="${cls}" ${locked ? 'disabled' : ''} style="border-color:${cls === 'ok' ? 'var(--success)' : cls === 'bad' ? 'var(--danger)' : 'var(--border-strong)'}">`;
      }).join('')}</div>`;
    }

    if (q.type === 'order') {
      if (!given.order) given.order = [];
      const display = opts.orderDisplay || (q.items || []).map((_, i) => i);
      body += `<p class="small muted" style="margin:0 0 8px">${T('quiz.orderHint')}</p>
        <div class="order-list">${display.map((orig) => {
        const pos = given.order.indexOf(orig);
        const placed = pos >= 0;
        let cls = 'order-item' + (placed ? ' placed' : '');
        if (result && q.items) {
          const correctPos = orig === given.order.length ? -1 : orig;
          cls += placed && given.order[pos] === orig && correctPos === pos ? '' : '';
        }
        return `<div class="${cls}" ${locked ? '' : `data-order="${orig}"`}><span class="pos">${placed ? pos + 1 : '·'}</span><span>${App.inline(q.items[orig])}</span></div>`;
      }).join('')}</div>`;
    }

    if (q.type === 'short') {
      const rub = q.rubric || [];
      body += `<div class="short-answer">
        <textarea id="short-text" placeholder="${T('quiz.shortPlaceholder')}" ${checked || opts.locked ? 'disabled' : ''}>${App.esc(given.text || '')}</textarea>
      </div>`;
      if (checked || given.revealed) {
        body += `<div class="feedback" role="status" aria-live="polite" style="background:var(--card);border-color:var(--border)">
          <div class="verdict">${T('quiz.modelAnswer')}</div>
          <p class="expl" style="white-space:pre-wrap">${App.inline(q.modelAnswer || '')}</p>
          <p style="font-weight:700;margin:12px 0 6px">${T('quiz.markYourself')}</p>
          <div class="rubric">${rub.map((r, i) => `<label><input type="checkbox" data-rubric="${i}" ${given.rubric && given.rubric[i] ? 'checked' : ''} ${checked ? 'disabled' : ''}><span>${App.inline(r)}</span></label>`).join('')}</div>
        </div>`;
      } else {
        body += `<div class="row" style="margin-top:10px"><button class="btn sm" id="reveal-model">${App.icon('sheet')} ${T('quiz.reveal')}</button></div>`;
      }
    }

    return `<p class="qprompt">${App.inline(q.prompt)}</p>${body}`;
  }

  function feedbackHtml(q, result) {
    const traceBtn = window.Visual ? window.Visual.traceButtonHtml(q.id) : '';
    const all = result.total > 0 && result.correct === result.total;
    const partial = !all && result.correct > 0;
    const cls = all ? 'ok' : 'bad';
    const verdict = all ? T('quiz.correct') : partial ? T('quiz.partly', { c: result.correct, t: result.total }) : T('quiz.incorrect');
    const steps = q.solution || q.steps || [];
    return `<div class="feedback ${cls}" role="status" aria-live="polite">
      <div class="verdict">${all ? App.icon('check') : App.icon('x')} ${verdict}</div>
      ${q.type !== 'short' && result.total ? `<p class="small" style="margin:0 0 6px"><b>${T('quiz.correctAnswer')}:</b> ${App.inline(correctText(q))}</p>` : ''}
      ${q.explanation ? `<p class="expl"><b>${T('quiz.why')}:</b> ${App.inline(q.explanation)}</p>` : ''}
      ${steps.length ? `<div style="margin-top:8px"><b class="small">${T('quiz.working')}</b><ol class="steps">${steps.map((s) => `<li>${App.inline(s)}</li>`).join('')}</ol></div>` : ''}
      ${traceBtn ? `<div class="row" style="margin-top:10px">${traceBtn}</div>` : ''}
    </div>`;
  }

  /* ---------------------------------------------------------- practice mode */
  Quiz.startPractice = function ({ questions, title, backHash, mode, sessionLabel }) {
    if (!questions || !questions.length) {
      App.toast(T('practice.noQuestions'));
      return;
    }
    Quiz.cleanup();
    runtime = {
      kind: 'practice',
      title: title || 'Practice',
      sessionLabel: sessionLabel || 'Practice',
      backHash: backHash || '#/practice',
      questions,
      given: {},
      checked: {},
      index: 0,
      orderShuffle: {},
      startedAt: Date.now(),
    };
    runtime.questions.forEach((q) => {
      runtime.given[q.id] = defaultGiven(q);
      if (q.type === 'order') runtime.orderShuffle[q.id] = shuffled((q.items || []).map((_, i) => i));
    });
    renderPractice();
  };

  function renderPractice() {
    const rt = runtime;
    if (!rt || rt.kind !== 'practice') return;
    if (rt.index >= rt.questions.length) return renderPracticeSummary();
    const q = rt.questions[rt.index];
    const given = rt.given[q.id];
    const result = rt.checked[q.id];
    const checked = !!result;

    view().innerHTML = `
      <div class="quiz-top">
        <span class="qcount">${T('common.question')} ${rt.index + 1} ${T('common.of')} ${rt.questions.length}</span>
        <span class="chip">${App.typeLabel(q.type)}</span>
        <span class="chip">${q.marks} ${q.marks === 1 ? T('common.marksOne') : T('common.marks')}</span>
        ${q.source ? `<span class="chip">${App.esc(q.source)}</span>` : ''}
        <span class="grow"></span>
        <a class="btn ghost sm" href="${App.esc(rt.backHash)}">${T('common.exit')}</a>
      </div>
      <div class="progressbar" style="margin-bottom:14px"><i style="width:${App.pct(rt.index, rt.questions.length)}%"></i></div>
      <div class="qcard">
        <div class="qmeta"><span class="chip accent">${App.diffLabel(q.difficulty)}</span><span class="chip">${App.esc(q.topic)}</span></div>
        ${questionHtml(q, given, result, { orderDisplay: rt.orderShuffle[q.id] })}
      </div>
      ${checked ? feedbackHtml(q, result) : ''}
      <div class="quiz-actions">
        ${checked
        ? `<button class="btn primary" id="next-q">${rt.index + 1 === rt.questions.length ? T('quiz.finish') : T('quiz.next')} ${App.icon('arrow')}</button>`
        : q.type === 'short' && given.revealed
          ? `<button class="btn primary" id="save-self">${T('quiz.saveSelf')}</button>`
          : `<button class="btn primary" id="check-q">${T('quiz.check')}</button><button class="btn ghost" id="skip-q">${T('quiz.skip')}</button>`}
        ${!checked && q.hints && q.hints.length ? '<button class="btn ghost" id="hint-q">' + T('quiz.hint') + '</button>' : ''}
      </div>
      <div id="hint-box"></div>
    `;
    bindQuestion(q, given, rt);
    const next = $('#next-q');
    if (next) next.addEventListener('click', () => { rt.index += 1; renderPractice(); window.scrollTo({ top: 0 }); });
    const check = $('#check-q');
    if (check) check.addEventListener('click', () => checkPractice(q, given));
    const skip = $('#skip-q');
    if (skip) skip.addEventListener('click', () => { rt.index += 1; renderPractice(); window.scrollTo({ top: 0 }); });
    const hint = $('#hint-q');
    if (hint) hint.addEventListener('click', () => {
      $('#hint-box').innerHTML = `<div class="callout tip"><div class="ct">${T('quiz.hintLabel')}</div><p>${(q.hints || []).map(App.inline).join(' · ')}</p></div>`;
      hint.remove();
    });
    if (window.L10N) window.L10N.localizePhrases(view());
  }

  function checkPractice(q, given) {
    const rt = runtime;
    if (q.type === 'short') {
      if (!given.revealed) { given.revealed = true; renderPractice(); return; }
      return;
    }
    if (!hasAnswer(q, given)) { App.toast(T('quiz.checkFirst')); return; }
    const result = grade(q, given);
    rt.checked[q.id] = result;
    App.recordAnswer(q, result.correctAll, result.score, 'practice');
    renderPractice();
  }

  function saveShortSelfAssessment() {
    const rt = runtime;
    const q = rt.questions[rt.index];
    const given = rt.given[q.id];
    const rub = q.rubric || [];
    const checkedCount = (given.rubric || []).filter(Boolean).length;
    const score = rub.length ? checkedCount / rub.length : 0;
    rt.checked[q.id] = { auto: false, total: rub.length, correct: checkedCount, score, correctAll: score >= 1, partial: score > 0 && score < 1 };
    App.recordAnswer(q, score >= 0.6, score, 'practice');
    renderPractice();
  }

  function renderPracticeSummary() {
    const rt = runtime;
    const results = rt.questions.map((q) => ({ q, result: rt.checked[q.id] || null }));
    const attempted = results.filter((r) => r.result);
    const full = attempted.filter((r) => r.result.correctAll);
    const missed = attempted.filter((r) => !r.result.correctAll);
    const marksEarned = attempted.reduce((s, r) => s + r.q.marks * (r.result.score || 0), 0);
    const marksTotal = rt.questions.reduce((s, q) => s + q.marks, 0);
    const pct = marksTotal ? Math.round((marksEarned / marksTotal) * 100) : 0;

    view().innerHTML = `
      <div class="crumbs"><a href="${App.esc(rt.backHash)}">${T('common.back')}</a> ${App.icon('arrow', 'ic')} <span>${App.esc(rt.title)}</span></div>
      <div class="card result-hero">
        <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.07em;font-weight:800">${App.esc(rt.sessionLabel)} ${T('quiz.complete')}</div>
        <div class="big">${pct}%</div>
        <p class="muted" style="margin:6px 0 0">${T('quiz.summaryLine', { c: full.length, t: rt.questions.length, e: App.fmtNum(marksEarned), m: marksTotal })}</p>
        <div class="row center" style="justify-content:center;margin-top:12px;flex-wrap:wrap">
          ${attempted.length ? `<span class="chip success">${T('quiz.correctCount', { n: full.length })}</span>` : ''}
          ${missed.length ? `<span class="chip danger">${T('quiz.toReview', { n: missed.length })}</span>` : ''}
          <span class="chip">${T('quiz.timeSpent', { t: App.duration((Date.now() - rt.startedAt) / 1000) })}</span>
        </div>
      </div>
      <div class="section-title"><h2>${T('quiz.questionBreakdown')}</h2></div>
      <div class="card pad">
        ${results.map((r, i) => `<div class="topic-row">
          <div class="row" style="gap:8px">
            ${r.result ? (r.result.correctAll ? '<span class="chip success">Correct</span>' : r.result.correct > 0 || r.result.score > 0 ? '<span class="chip warn">' + T('quiz.partialChip') + '</span>' : '<span class="chip danger">' + T('quiz.wrongChip') + '</span>') : '<span class="chip">' + T('common.skip') + '</span>'}
            <span class="small">${App.esc(String(i + 1))}. ${App.inline(r.q.prompt.slice(0, 100))}${r.q.prompt.length > 100 ? '…' : ''}</span>
          </div>
          <span class="tiny muted">${r.q.marks} ${T('common.marks')}</span>
        </div>`).join('')}
      </div>
      <div class="quiz-actions" style="margin-top:16px">
        ${missed.length ? `<button class="btn primary" id="retry-missed">${T('quiz.retryMissed', { n: missed.length })}</button>` : ''}
        <button class="btn" id="retry-all">${T('quiz.retryAll', { n: rt.questions.length })}</button>
        <a class="btn" href="${App.esc(rt.backHash)}">${T('common.done')}</a>
      </div>
    `;
    const retryMissed = $('#retry-missed');
    if (retryMissed) retryMissed.addEventListener('click', () => {
      Quiz.startPractice({ questions: missed.map((r) => r.q), title: rt.title, backHash: rt.backHash, sessionLabel: rt.sessionLabel + ' · retry' });
    });
    $('#retry-all').addEventListener('click', () => {
      Quiz.startPractice({ questions: rt.questions, title: rt.title, backHash: rt.backHash, sessionLabel: rt.sessionLabel });
    });
    if (window.L10N) window.L10N.localizePhrases(view());
  }

  /* ---------------------------------------------------------- exam mode */
  /** Exam countdown always uses minutes:seconds (e.g. 120:00 down to 0:00). */
  function examClock(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  const onBeforeUnload = (e) => {
    if (Quiz.isRunning()) { e.preventDefault(); e.returnValue = ''; }
  };

  Quiz.isRunning = () => !!runtime && runtime.kind === 'exam' && !runtime.submitted;

  Quiz.beforeLeave = async function () {
    if (!Quiz.isRunning()) return true;
    return await App.confirm(
      'Leave the exam?',
      'The timer is still running and every answer from this attempt will be lost. Leave anyway?',
      { ok: T('quiz.leaveOk'), cancel: T('quiz.keepWorking'), danger: true }
    );
  };

  Quiz.cleanup = function () {
    if (runtime && runtime.timerId) clearInterval(runtime.timerId);
    window.removeEventListener('beforeunload', onBeforeUnload);
    runtime = null;
  };

  Quiz.startExam = function (exam) {
    Quiz.cleanup();
    const items = [];
    (exam.sections || []).forEach((sec) => sec.questions.forEach((q) => items.push({ q, section: sec })));
    runtime = {
      kind: 'exam',
      exam,
      items,
      given: {},
      flags: {},
      index: 0,
      orderShuffle: {},
      startedAt: Date.now(),
      deadline: Date.now() + exam.def.durationMinutes * 60000,
      submitted: false,
      timerId: null,
    };
    items.forEach(({ q }) => {
      runtime.given[q.id] = defaultGiven(q);
      if (q.type === 'order') runtime.orderShuffle[q.id] = shuffled((q.items || []).map((_, i) => i));
    });
    window.addEventListener('beforeunload', onBeforeUnload);
    startTimer();
    renderExam();
  };

  function startTimer() {
    const rt = runtime;
    if (!rt) return;
    clearInterval(rt.timerId);
    rt.timerId = setInterval(() => {
      if (!runtime || runtime !== rt || rt.submitted) { clearInterval(rt.timerId); return; }
      const left = Math.max(0, Math.round((rt.deadline - Date.now()) / 1000));
      const el = document.getElementById('exam-timer');
      if (el) {
        el.innerHTML = `${App.icon('clock')} ${examClock(left)}`;
        el.classList.toggle('low', left <= 300);
      }
      if (left <= 0) {
        clearInterval(rt.timerId);
        finalizeExam(true);
      }
    }, 250);
  }

  function examAnsweredCount() {
    const rt = runtime;
    return rt.items.filter(({ q }) => hasAnswer(q, rt.given[q.id])).length;
  }

  function renderExam() {
    const rt = runtime;
    if (!rt || rt.submitted) return;
    const item = rt.items[rt.index];
    const q = item.q;
    const given = rt.given[q.id];
    const flagged = !!rt.flags[rt.index];
    const left = Math.max(0, Math.round((rt.deadline - Date.now()) / 1000));
    const answered = examAnsweredCount();

    view().innerHTML = `
      <div class="quiz-top">
        <span class="qcount">${T('common.question')} ${rt.index + 1} ${T('common.of')} ${rt.items.length}</span>
        <span class="chip accent">${App.esc(item.section.title)}</span>
        <span class="chip">${q.marks} ${q.marks === 1 ? T('common.marksOne') : T('common.marks')}</span>
        <span class="grow"></span>
        <div class="exam-timer ${left <= 300 ? 'low' : ''}" id="exam-timer">${App.icon('clock')} ${examClock(left)}</div>
        <button class="btn ghost sm" id="exit-exam">${T('common.exit')}</button>
      </div>
      <div class="exam-layout">
        <div>
          <div class="qcard">
            <div class="qmeta"><span class="chip">${App.esc(App.typeLabel(q.type))}</span><span class="chip">${App.esc(q.topic)}</span><span class="chip">${App.esc(q.source)}</span></div>
            ${questionHtml(q, given, null, { orderDisplay: rt.orderShuffle[q.id] })}
          </div>
          <div class="quiz-actions">
            <button class="btn" id="prev-q" ${rt.index === 0 ? 'disabled' : ''}>${App.icon('back')} ${T('common.previous')}</button>
            <button class="btn" id="flag-q">${App.icon('flag')} ${flagged ? T('quiz.unflag') : T('quiz.flag')}</button>
            ${rt.index + 1 < rt.items.length
        ? '<button class="btn primary" id="next-q">Next ' + App.icon('arrow') + '</button>'
        : '<button class="btn success" id="submit-q">' + T('quiz.submit') + '</button>'}
          </div>
        </div>
        <aside class="exam-side card pad stack">
          <div class="row between"><strong>${T('quiz.questionMap')}</strong><span class="tiny muted">${T('quiz.answered', { a: answered, n: rt.items.length })}</span></div>
          <div class="qnav" id="qnav">${rt.items.map((it, i) => {
        const cls = i === rt.index ? 'current' : hasAnswer(it.q, rt.given[it.q.id]) ? 'done' : '';
        const flag = rt.flags[i] ? 'flagged' : '';
        return `<button class="${cls} ${flag}" data-jump="${i}" aria-label="${T('common.question')} ${i + 1}">${i + 1}</button>`;
      }).join('')}</div>
          <button class="btn primary block" id="submit-q2">${T('quiz.submit')}</button>
          <p class="tiny muted" style="margin:0">${T('quiz.unansweredNote')}</p>
        </aside>
      </div>
    `;
    bindQuestion(q, given, runtime);
    $$('[data-jump]').forEach((b) => b.addEventListener('click', () => { runtime.index = Number(b.dataset.jump); renderExam(); window.scrollTo({ top: 0 }); }));
    const prev = $('#prev-q');
    if (prev) prev.addEventListener('click', () => { runtime.index = Math.max(0, runtime.index - 1); renderExam(); window.scrollTo({ top: 0 }); });
    const next = $('#next-q');
    if (next) next.addEventListener('click', () => { runtime.index = Math.min(runtime.items.length - 1, runtime.index + 1); renderExam(); window.scrollTo({ top: 0 }); });
    const flag = $('#flag-q');
    if (flag) flag.addEventListener('click', () => { runtime.flags[runtime.index] = !runtime.flags[runtime.index]; renderExam(); });
    const exitBtn = $('#exit-exam');
    if (exitBtn) exitBtn.addEventListener('click', async () => {
      const ok = await Quiz.beforeLeave();
      if (ok) { Quiz.cleanup(); location.hash = '#/exam'; }
    });
    const submit = $('#submit-q');
    if (submit) submit.addEventListener('click', requestSubmit);
    const submit2 = $('#submit-q2');
    if (submit2) submit2.addEventListener('click', requestSubmit);
    if (window.L10N) window.L10N.localizePhrases(view());
  }

  async function requestSubmit() {
    const rt = runtime;
    if (!rt || rt.submitted) return;
    const answered = examAnsweredCount();
    const unanswered = rt.items.length - answered;
    const ok = await App.confirm(
      'Submit the exam?',
      T('quiz.submitBody', { a: answered, n: rt.items.length, u: unanswered ? ' ' + T('quiz.submitUnanswered', { u: unanswered }) : '' }),
      { ok: T('quiz.submit'), cancel: T('quiz.keepWorking') }
    );
    if (ok) finalizeExam(false);
  }

  function finalizeExam(auto) {
    const rt = runtime;
    if (!rt || rt.submitted) return;
    rt.submitted = true;
    clearInterval(rt.timerId);
    window.removeEventListener('beforeunload', onBeforeUnload);
    rt.results = rt.items.map(({ q, section }) => {
      const given = rt.given[q.id];
      const result = grade(q, given);
      return { q, section, given, result, score: result.auto ? result.score * q.marks : 0 };
    });
    rt.durationSec = Math.round((Date.now() - rt.startedAt) / 1000);
    rt.attemptId = 'att-' + Date.now() + '-' + Math.floor(Math.random() * 999);
    persistAttempt();
    renderExamResults(auto);
  }

  function sectionScores(rt) {
    return (rt.exam.sections || []).map((sec) => {
      const items = rt.results.filter((r) => r.section === sec);
      const total = items.reduce((s, r) => s + r.q.marks, 0);
      const score = items.reduce((s, r) => s + r.score, 0);
      return { title: sec.title, id: sec.id, total, score };
    });
  }

  function examTotals(rt) {
    const total = rt.results.reduce((s, r) => s + r.q.marks, 0);
    const score = rt.results.reduce((s, r) => s + r.score, 0);
    return { total, score, percent: total ? Math.round((score / total) * 100) : 0 };
  }

  function buildAttempt(rt) {
    const t = examTotals(rt);
    return {
      id: rt.attemptId,
      examId: rt.exam.def.id,
      examTitle: rt.exam.def.title,
      ts: Date.now(),
      score: Number(t.score.toFixed(2)),
      total: t.total,
      percent: t.percent,
      durationSec: rt.durationSec,
      sectionScores: sectionScores(rt).map((s) => ({ title: s.title, score: Number(s.score.toFixed(2)), total: s.total })),
      details: rt.results.map((r) => ({ id: r.q.id, score: Number(r.score.toFixed(3)) })),
    };
  }

  function persistAttempt() {
    const rt = runtime;
    if (!rt) return;
    const attempt = buildAttempt(rt);
    const attempts = App.store.attempts || (App.store.attempts = []);
    const idx = attempts.findIndex((a) => a.id === attempt.id);
    if (idx >= 0) attempts[idx] = attempt; else attempts.unshift(attempt);
    App.store.attempts = attempts.slice(0, 40);
    App.save();
  }

  function gradeBand(percent) {
    if (percent >= 85) return { label: T('quiz.bandExcellent'), cls: 'success' };
    if (percent >= 70) return { label: T('quiz.bandStrongPass'), cls: 'success' };
    if (percent >= 50) return { label: T('quiz.bandPass'), cls: 'warn' };
    return { label: T('quiz.bandNeedsWork'), cls: 'danger' };
  }

  function renderExamResults(auto) {
    const rt = runtime;
    if (!rt) return;
    const t = examTotals(rt);
    const band = gradeBand(t.percent);
    const selfMarked = rt.results.filter((r) => !r.result.auto);
    const selfMarks = selfMarked.reduce((s, r) => s + r.q.marks, 0);
    const modScores = {};
    rt.results.forEach((r) => {
      const m = modScores[r.q.module] || (modScores[r.q.module] = { score: 0, total: 0 });
      m.score += r.score;
      m.total += r.q.marks;
    });
    const weakMod = Object.keys(modScores)
      .filter((k) => modScores[k].total > 0 && modScores[k].score / modScores[k].total < 0.6)
      .sort((a, b) => modScores[a].score / modScores[a].total - modScores[b].score / modScores[b].total)[0];
    const weakEntry = weakMod ? App.data.modulesById.get(weakMod) : null;

    view().innerHTML = `
      <div class="crumbs"><a href="#/exam">${T('exam.title')}</a> ${App.icon('arrow', 'ic')} <span>${App.esc(rt.exam.def.title)}</span></div>
      ${auto ? '<div class="callout exam"><div class="ct">' + T('quiz.timeUp') + '</div><p>' + T('quiz.timeUpBody') + '</p></div>' : ''}
      <div class="card result-hero">
        <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.07em;font-weight:800">${App.esc(rt.exam.def.title)} · result</div>
        <div class="big" id="res-score">${App.fmtNum(t.score)}<span class="of">/${t.total}</span></div>
        <p class="muted" style="margin:6px 0 0"><span id="res-pct">${t.percent}</span>% · ${App.duration(rt.durationSec)} ${T('quiz.used')} · <span class="chip ${band.cls}" id="res-band">${band.label}</span></p>
        <p class="tiny muted" style="margin:8px 0 0">${selfMarks ? T('quiz.selfGradingNote', { m: selfMarks }) : T('quiz.autoMarkedNote')}</p>
      </div>

      <div class="section-title"><h2>${T('quiz.sectionBreakdown')}</h2></div>
      <div class="card pad" id="section-scores">
        ${sectionScores(rt).map((s, i) => `<div class="section-score"><span class="lbl">${App.esc(s.title)}</span><span class="val" id="sec-${i}">${App.fmtNum(s.score)} / ${s.total}</span></div>`).join('')}
      </div>

      <div class="section-title"><h2>${T('quiz.reviewAll')}</h2></div>
      <div class="stack" id="review-list">
        ${rt.results.map((r, i) => reviewItemHtml(r, i)).join('')}
      </div>

      <div class="quiz-actions" style="margin-top:18px">
        <button class="btn primary" id="retake">${T('quiz.retakePaper')}</button>
        <a class="btn" href="#/exam">${T('exam.backToExams')}</a>
        ${weakEntry ? `<a class="btn" href="#/learn/${weakEntry.meta.id}">Revise ${App.esc(App.moduleText ? App.moduleText(weakEntry).shortTitle : (weakEntry.data.shortTitle || weakEntry.meta.title))}</a>` : ''}
      </div>
    `;
    wireReview(rt);
    const retake = $('#retake');
    if (retake) retake.addEventListener('click', () => Quiz.startExam(rt.exam));
    if (window.L10N) window.L10N.localizePhrases(view());
  }

  function reviewItemHtml(r, i) {
    const q = r.q;
    const res = r.result;
    const answered = hasAnswer(q, r.given);
    let status = '<span class="chip">' + T('common.skip') + '</span>';
    if (answered) {
      if (res.auto) status = res.correctAll ? '<span class="chip success">' + T('quiz.correct') + '</span>' : res.correct > 0 ? '<span class="chip warn">' + T('quiz.partial') + '</span>' : '<span class="chip danger">' + T('quiz.incorrect') + '</span>';
      else status = '<span class="chip warn">' + T('quiz.selfAssessed') + '</span>';
    }
    const cls = !answered ? 'skip' : res.auto ? (res.correctAll ? 'ok' : 'bad') : (res.score >= 0.6 ? 'ok' : 'bad');
    return `<div class="review-item ${cls}" id="rev-${i}">
      <div class="row between wrap" style="gap:8px;margin-bottom:6px">
        <div class="row wrap" style="gap:6px"><b>Q${i + 1}</b><span class="chip">${App.typeLabel(q.type)}</span><span class="chip">${q.marks} ${T('common.marks')}</span>${status}</div>
        <span class="tiny muted">${App.esc(q.topic)}</span>
      </div>
      <div class="rq">${App.inline(q.prompt)}</div>
      ${q.code ? `<pre class="code"><code>${App.esc(q.code)}</code></pre>` : ''}
      <div class="ra" style="margin-top:6px"><b>${T('quiz.yourAnswer')}:</b> ${App.inline(givenText(q, r.given))}</div>
      ${res.auto ? `<div class="ra"><b>${T('quiz.correctAnswer')}:</b> ${App.inline(correctText(q))}</div>` : ''}
      ${q.explanation ? `<div class="ra"><b>${T('quiz.why')}:</b> ${App.inline(q.explanation)}</div>` : ''}
      ${!res.auto && q.modelAnswer ? `<div class="ra"><b>${T('quiz.modelAnswer')}:</b> <span style="white-space:pre-wrap">${App.inline(q.modelAnswer)}</span></div>` : ''}
      ${(q.solution || q.steps || []).length ? `<ol class="steps" style="margin-top:6px">${(q.solution || q.steps).map((s) => `<li>${App.inline(s)}</li>`).join('')}</ol>` : ''}
      ${window.Visual ? `<div class="row" style="margin-top:8px">${window.Visual.traceButtonHtml(q.id)}</div>` : ''}
      ${!res.auto ? `<div class="rubric" style="margin-top:8px">${(q.rubric || []).map((rb, ri) => `<label><input type="checkbox" data-self="${i}" data-ri="${ri}" ${r.given.rubric && r.given.rubric[ri] ? 'checked' : ''}><span>${App.inline(rb)}</span></label>`).join('')}</div>` : ''}
    </div>`;
  }

  function wireReview(rt) {
    $$('[data-self]').forEach((cb) => cb.addEventListener('change', () => {
      const i = Number(cb.dataset.self);
      const ri = Number(cb.dataset.ri);
      const r = rt.results[i];
      if (!r.given.rubric) r.given.rubric = [];
      r.given.rubric[ri] = cb.checked;
      const rub = r.q.rubric || [];
      const count = r.given.rubric.filter(Boolean).length;
      r.score = rub.length ? (count / rub.length) * r.q.marks : 0;
      persistAttempt();
      updateExamTotalsDom(rt);
    }));
  }

  function updateExamTotalsDom(rt) {
    const t = examTotals(rt);
    const band = gradeBand(t.percent);
    const scoreEl = document.getElementById('res-score');
    if (scoreEl) scoreEl.innerHTML = `${App.fmtNum(t.score)}<span class="of">/${t.total}</span>`;
    const pctEl = document.getElementById('res-pct');
    if (pctEl) pctEl.textContent = String(t.percent);
    const bandEl = document.getElementById('res-band');
    if (bandEl) { bandEl.className = 'chip ' + band.cls; bandEl.textContent = band.label; }
    sectionScores(rt).forEach((s, i) => {
      const el = document.getElementById('sec-' + i);
      if (el) el.textContent = `${App.fmtNum(s.score)} / ${s.total}`;
    });
  }

  /* ---------------------------------------------------------- binding */
  function bindQuestion(q, given, rt) {
    if (q.type === 'mcq') {
      $$('[data-choice]').forEach((b) => b.addEventListener('click', () => {
        given.choice = b.dataset.choice;
        $$('[data-choice]').forEach((x) => x.classList.toggle('sel', x.dataset.choice === given.choice));
      }));
    }
    if (q.type === 'tf') {
      $$('[data-tf]').forEach((b) => b.addEventListener('click', () => {
        given.value = b.dataset.tf === 'true';
        $$('[data-tf]').forEach((x) => x.classList.toggle('sel', (x.dataset.tf === 'true') === given.value));
      }));
    }
    if (q.type === 'numeric') {
      $$('[data-field]').forEach((inp) => inp.addEventListener('input', () => {
        given.fields[inp.dataset.field] = inp.value;
      }));
      $$('[data-concl]').forEach((b) => b.addEventListener('click', () => {
        given.conclusion = b.dataset.concl;
        $$('[data-concl]').forEach((x) => x.classList.toggle('sel', x.dataset.concl === given.conclusion));
      }));
    }
    if (q.type === 'code-output') {
      $$('[data-line]').forEach((inp) => inp.addEventListener('input', () => {
        given.lines[Number(inp.dataset.line)] = inp.value;
      }));
    }
    if (q.type === 'order') {
      $$('[data-order]').forEach((el) => el.addEventListener('click', () => {
        if (el.dataset.locked) return;
        const orig = Number(el.dataset.order);
        const pos = given.order.indexOf(orig);
        if (pos >= 0) given.order.splice(pos, 1);
        else if (given.order.length < q.items.length) given.order.push(orig);
        if (rt.kind === 'practice') renderPractice(); else renderExam();
      }));
    }
    if (q.type === 'short') {
      const ta = $('#short-text');
      if (ta) ta.addEventListener('input', () => { given.text = ta.value; });
      const reveal = $('#reveal-model');
      if (reveal) reveal.addEventListener('click', () => { given.revealed = true; if (rt.kind === 'practice') renderPractice(); else renderExam(); });
      $$('[data-rubric]').forEach((cb) => cb.addEventListener('change', () => {
        if (!given.rubric) given.rubric = [];
        given.rubric[Number(cb.dataset.rubric)] = cb.checked;
      }));
      const save = $('#save-self');
      if (save) save.addEventListener('click', saveShortSelfAssessment);
    }
    if (rt.kind === 'exam') {
      const submit = $('#submit-q2');
      if (submit && !submit.dataset.bound) { submit.dataset.bound = '1'; submit.addEventListener('click', requestSubmit); }
    }
  }

  /* ---------------------------------------------------------- header helpers */
  Quiz.updateTimerLabel = function () {
    const rt = runtime;
    if (!rt || rt.kind !== 'exam') return;
    const el = document.getElementById('exam-timer');
    if (!el) return;
    const left = Math.max(0, Math.round((rt.deadline - Date.now()) / 1000));
    el.innerHTML = `${App.icon('clock')} ${examClock(left)}`;
    el.classList.toggle('low', left <= 300);
  };
})();
