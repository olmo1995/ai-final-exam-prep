#!/usr/bin/env node
/**
 * Schema + integrity validator for the AI Final Exam Study Hub data files.
 *
 *   node tools/validate.mjs            # validate everything that exists (missing files = WARN)
 *   node tools/validate.mjs --strict   # missing files are ERRORs
 *   node tools/validate.mjs m03 m05    # validate only these module/question/paper files
 *
 * Exit code 0 = no errors. Warnings never fail the run.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const STRICT = process.argv.includes('--strict');
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);

const readJson = (rel) => {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  try {
    return JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch (e) {
    err(rel, `invalid JSON: ${e.message}`);
    return null;
  }
};

const EXPECTED_MODULES = [
  ['m01', 1, 'Foundations: States, Environments & the AI Pipeline'],
  ['m02', 2, 'Graph Search Basics: BFS & DFS'],
  ['m03', 3, 'Uniform-Cost Search (UCS)'],
  ['m04', 4, 'A* Search & Heuristics'],
  ['m05', 5, 'Minimax & Alpha-Beta Pruning'],
  ['m06', 6, 'Rules, Forward Chaining & Planning'],
  ['m07', 7, "Bayesian Inference & Bayes' Rule"],
  ['m08', 8, 'Expected Utility & Decisions Under Uncertainty'],
  ['m09', 9, 'Supervised Learning: Classification vs Regression'],
  ['m10', 10, 'Logistic Regression & Gradient Descent'],
  ['m11', 11, 'Reinforcement Learning & Q-Learning'],
  ['m12', 12, 'Python Code Tracing & Exam Strategy'],
];
const MODULE_IDS = EXPECTED_MODULES.map((m) => m[0]);
const QUESTION_TYPES = new Set(['mcq', 'tf', 'numeric', 'code-output', 'short', 'order']);
const BLOCK_TYPES = new Set(['p', 'list', 'table', 'formula', 'callout', 'code', 'steps', 'keyval', 'example']);
const CALLOUTS = new Set(['exam', 'tip', 'trap', 'note']);
const PAPER_SPECS = {
  'q-paper-b': {
    idPrefix: 'pb',
    marks: {
      'mcq': 10, 'tf': 5,
      calc: [7, 6, 6, 8, 8], code: [5, 5, 5], int: [10, 10],
    },
    requiredIds: [
      ...Array.from({ length: 10 }, (_, i) => `pb-mcq-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 5 }, (_, i) => `pb-tf-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 5 }, (_, i) => `pb-calc-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 3 }, (_, i) => `pb-code-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 2 }, (_, i) => `pb-int-${String(i + 1).padStart(2, '0')}`),
    ],
  },
  'q-paper-c': {
    idPrefix: 'pc',
    marks: {
      'mcq': 10, 'tf': 5,
      calc: [7, 6, 6, 8, 8], code: [5, 5, 5], int: [10, 10],
    },
    requiredIds: [
      ...Array.from({ length: 10 }, (_, i) => `pc-mcq-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 5 }, (_, i) => `pc-tf-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 5 }, (_, i) => `pc-calc-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 3 }, (_, i) => `pc-code-${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 2 }, (_, i) => `pc-int-${String(i + 1).padStart(2, '0')}`),
    ],
  },
};

const want = (id) => ONLY.length === 0 || ONLY.some((x) => id === x || id.includes(x));

// ---------------------------------------------------------------- text helpers
const checkText = (file, where, text) => {
  if (typeof text !== 'string') return;
  if (/<\/?[a-zA-Z][^>]*>/.test(text)) warn(file, `${where}: looks like HTML — use plain text`);
  if (/\$[^$]+\$|\\frac|\\sum|\\alpha/.test(text)) warn(file, `${where}: LaTeX detected — use Unicode math`);
  if (text.length > 1200) warn(file, `${where}: very long text block (${text.length} chars)`);
};

const checkStringList = (file, where, list, { min = 1, max = 12, maxLen = 260 } = {}) => {
  if (!Array.isArray(list)) { err(file, `${where}: must be an array`); return; }
  if (list.length < min) err(file, `${where}: needs at least ${min} items`);
  if (list.length > max) err(file, `${where}: too many items (${list.length} > ${max})`);
  list.forEach((s, i) => {
    if (!isStr(s)) err(file, `${where}[${i}]: must be a non-empty string`);
    else {
      checkText(file, `${where}[${i}]`, s);
      if (s.length > maxLen) warn(file, `${where}[${i}]: item too long (${s.length} > ${maxLen})`);
    }
  });
};

// ---------------------------------------------------------------- modules
const validateBlock = (file, where, b) => {
  if (!isObj(b)) return err(file, `${where}: block must be an object`);
  if (!BLOCK_TYPES.has(b.type)) return err(file, `${where}: unknown block type "${b.type}"`);
  switch (b.type) {
    case 'p':
      if (!isStr(b.text)) err(file, `${where}: p.text required`);
      checkText(file, `${where}.text`, b.text);
      break;
    case 'list':
      checkStringList(file, `${where}.items`, b.items, { max: 15 });
      if (b.ordered !== undefined && typeof b.ordered !== 'boolean') err(file, `${where}: ordered must be boolean`);
      break;
    case 'table':
      if (!Array.isArray(b.head) || b.head.length < 2) err(file, `${where}: table.head needs ≥2 columns`);
      else b.head.forEach((h, i) => isStr(h) || err(file, `${where}.head[${i}]: must be a string`));
      if (!Array.isArray(b.rows) || b.rows.length < 1) err(file, `${where}: table.rows required`);
      else b.rows.forEach((r, ri) => {
        if (!Array.isArray(r) || r.length !== b.head.length) err(file, `${where}.rows[${ri}]: column count mismatch`);
        else r.forEach((c, ci) => isStr(String(c ?? '')) || err(file, `${where}.rows[${ri}][${ci}]: empty cell`));
      });
      break;
    case 'formula':
      if (!isStr(b.text)) err(file, `${where}: formula.text required`);
      checkText(file, `${where}.text`, b.text);
      break;
    case 'callout':
      if (!CALLOUTS.has(b.variant)) err(file, `${where}: callout.variant must be exam|tip|trap|note`);
      if (!isStr(b.title)) err(file, `${where}: callout.title required`);
      if (!isStr(b.text)) err(file, `${where}: callout.text required`);
      checkText(file, `${where}.text`, b.text);
      break;
    case 'code':
      if (!isStr(b.code)) err(file, `${where}: code.code required`);
      if (b.language !== 'python') warn(file, `${where}: language should be "python"`);
      break;
    case 'steps':
      checkStringList(file, `${where}.items`, b.items, { max: 10, maxLen: 300 });
      break;
    case 'keyval':
      if (!Array.isArray(b.items) || b.items.length < 2) err(file, `${where}: keyval.items needs ≥2 items`);
      else b.items.forEach((kv, i) => {
        if (!isObj(kv) || !isStr(kv.k) || !isStr(String(kv.v ?? ''))) err(file, `${where}.items[${i}]: needs k and v`);
      });
      break;
    case 'example':
      if (!isStr(b.title)) err(file, `${where}: example.title required`);
      if (!isStr(b.body)) err(file, `${where}: example.body required`);
      checkText(file, `${where}.body`, b.body);
      break;
  }
};

const validateModule = (file, m, courseEntry) => {
  if (!isObj(m)) return err(file, 'module must be a JSON object');
  if (m.id !== courseEntry.id) err(file, `id must be "${courseEntry.id}"`);
  if (m.number !== courseEntry.number) err(file, `number must be ${courseEntry.number}`);
  if (m.title !== courseEntry.title) err(file, `title must exactly equal course.json title: "${courseEntry.title}"`);
  for (const field of ['shortTitle', 'summary']) if (!isStr(m[field])) err(file, `${field} required`);
  checkStringList(file, 'examCoverage', m.examCoverage, { max: 8, maxLen: 140 });
  checkStringList(file, 'learningGoals', m.learningGoals, { min: 3, max: 5, maxLen: 220 });

  if (!Array.isArray(m.sections) || m.sections.length < 4 || m.sections.length > 7) {
    err(file, 'sections: need 4–6 sections');
  } else {
    m.sections.forEach((s, si) => {
      const w = `sections[${si}]`;
      if (!isObj(s)) return err(file, `${w}: must be an object`);
      if (!isStr(s.id)) err(file, `${w}.id required`);
      if (!isStr(s.heading)) err(file, `${w}.heading required`);
      if (!Array.isArray(s.blocks) || s.blocks.length < 3) err(file, `${w}.blocks: need ≥3 blocks`);
      else s.blocks.forEach((b, bi) => validateBlock(file, `${w}.blocks[${bi}]`, b));
    });
  }

  if (!Array.isArray(m.definitions) || m.definitions.length < 3 || m.definitions.length > 10) err(file, 'definitions: need 3–8 terms');
  else m.definitions.forEach((d, i) => {
    if (!isObj(d) || !isStr(d.term) || !isStr(d.definition)) err(file, `definitions[${i}]: needs term + definition`);
  });

  if (!Array.isArray(m.formulas) || m.formulas.length < 1) err(file, 'formulas: need ≥1');
  else m.formulas.forEach((f, i) => {
    if (!isObj(f) || !isStr(f.name) || !isStr(f.text)) err(file, `formulas[${i}]: needs name + text`);
  });

  checkStringList(file, 'examTips', m.examTips, { min: 3, max: 5, maxLen: 260 });
  checkStringList(file, 'commonTraps', m.commonTraps, { min: 2, max: 4, maxLen: 260 });
  checkStringList(file, 'checklist', m.checklist, { min: 5, max: 8, maxLen: 220 });
};

// ---------------------------------------------------------------- questions
const validateQuestion = (file, q, registerId) => {
  const id = q && q.id;
  const w = `question ${id ?? '?'}`;
  if (!isObj(q)) return err(file, 'question must be an object');
  if (!isStr(q.id)) return err(file, 'question.id required');
  if (!/^(m\d{2}-q\d{2}|p[bc]-(?:mcq|tf|calc|code|int)-\d{2})$/.test(q.id)) {
    err(file, `${w}: id must look like m03-q01 or pb-calc-04`);
  }
  if (!MODULE_IDS.includes(q.module)) err(file, `${w}: module must be m01…m12`);
  for (const f of ['topic', 'prompt', 'explanation', 'source']) if (!isStr(q[f])) err(file, `${w}: ${f} required`);
  if (!QUESTION_TYPES.has(q.type)) err(file, `${w}: type must be ${[...QUESTION_TYPES].join('|')}`);
  if (![1, 2, 3].includes(q.difficulty)) err(file, `${w}: difficulty must be 1, 2 or 3`);
  if (!isInt(q.marks) || q.marks < 1 || q.marks > 10) err(file, `${w}: marks must be an integer 1–10`);
  checkText(file, `${w}.prompt`, q.prompt);
  checkText(file, `${w}.explanation`, q.explanation);
  if (q.steps !== undefined) {
    if (!Array.isArray(q.steps)) err(file, `${w}: steps must be an array`);
    else q.steps.forEach((s, i) => { if (!isStr(s)) err(file, `${w}: steps[${i}] must be a string`); });
  }
  if (q.hints !== undefined && !Array.isArray(q.hints)) err(file, `${w}: hints must be an array`);
  registerId(q.id);

  switch (q.type) {
    case 'mcq': {
      if (!Array.isArray(q.choices) || q.choices.length < 3 || q.choices.length > 4) err(file, `${w}: mcq needs 3–4 choices`);
      else {
        const ids = q.choices.map((c) => c && c.id);
        if (new Set(ids).size !== ids.length) err(file, `${w}: duplicate choice ids`);
        q.choices.forEach((c, i) => {
          if (!isObj(c) || !isStr(c.id) || !isStr(c.text)) err(file, `${w}: choices[${i}] needs id + text`);
        });
        if (!ids.includes(q.answer)) err(file, `${w}: answer "${q.answer}" not among choices`);
      }
      break;
    }
    case 'tf':
      if (typeof q.answer !== 'boolean') err(file, `${w}: tf answer must be true/false`);
      break;
    case 'numeric': {
      if (q.code !== undefined && !isStr(q.code)) err(file, `${w}: code must be a string`);
      if (q.solution !== undefined) {
        if (!Array.isArray(q.solution) || q.solution.length < 1) err(file, `${w}: solution must be an array of steps`);
        else if (q.steps !== undefined) err(file, `${w}: use either solution or steps, not both`);
      }
      if (!Array.isArray(q.fields) || q.fields.length < 1 || q.fields.length > 6) {
        err(file, `${w}: numeric needs 1–6 fields`);
      } else {
        const fids = new Set();
        q.fields.forEach((f, i) => {
          if (!isObj(f) || !isStr(f.id) || !isStr(f.label)) err(file, `${w}: fields[${i}] needs id + label`);
          else {
            if (fids.has(f.id)) err(file, `${w}: duplicate field id ${f.id}`);
            fids.add(f.id);
            if (!isNum(f.answer)) err(file, `${w}.${f.id}: answer must be a JSON number (not a string)`);
            if (f.tolerance !== undefined && (!isNum(f.tolerance) || f.tolerance <= 0 || f.tolerance > 1)) {
              err(file, `${w}.${f.id}: tolerance must be a number in (0, 1]`);
            }
          }
        });
      }
      if (q.conclusion !== undefined) {
        const c = q.conclusion;
        if (!isObj(c) || !isStr(c.prompt)) err(file, `${w}: conclusion needs prompt`);
        if (!Array.isArray(c.choices) || c.choices.length < 2) err(file, `${w}: conclusion needs ≥2 choices`);
        else if (!c.choices.some((ch) => ch && ch.id === c.answer)) err(file, `${w}: conclusion answer not among choices`);
      }
      break;
    }
    case 'code-output': {
      if (!isStr(q.code)) err(file, `${w}: code-output needs code`);
      if (!Array.isArray(q.expected) || q.expected.length < 1) err(file, `${w}: expected must be a non-empty array`);
      else if (q.expected.some((e) => typeof e !== 'string')) err(file, `${w}: expected entries must be strings`);
      if (q.normalize !== undefined && !['trim', 'none'].includes(q.normalize)) err(file, `${w}: normalize must be trim|none`);
      break;
    }
    case 'short':
      checkStringList(file, `${w}.rubric`, q.rubric, { min: 3, max: 6, maxLen: 240 });
      if (!isStr(q.modelAnswer)) err(file, `${w}: modelAnswer required`);
      else checkText(file, `${w}.modelAnswer`, q.modelAnswer);
      break;
    case 'order':
      checkStringList(file, `${w}.items`, q.items, { min: 3, max: 6, maxLen: 200 });
      break;
  }
};

const validateQuestionFile = (rel, expectedPrefix) => {
  const doc = readJson(rel);
  if (!doc) {
    if (STRICT) err(rel, 'missing file');
    else warn(rel, 'missing file (not built yet)');
    return [];
  }
  if (!isObj(doc) || !Array.isArray(doc.items)) return err(rel, 'root must be {file, items: []}') || [];
  const items = doc.items;
  items.forEach((q, i) => {
    if (!isObj(q)) return err(rel, `items[${i}]: must be an object`);
    validateQuestion(rel, q, () => {});
    if (expectedPrefix) {
      const prefix = q.id ? q.id.split('-')[0] : '';
      if (prefix !== expectedPrefix) err(rel, `items[${i}]: id "${q.id}" must start with "${expectedPrefix}-"`);
    }
  });
  return items;
};

// ---------------------------------------------------------------- main
const course = readJson('data/course.json');
if (!course) {
  err('data/course.json', 'missing — run from the repo root');
} else {
  if (!Array.isArray(course.modules) || course.modules.length !== EXPECTED_MODULES.length) {
    err('data/course.json', `modules must list ${EXPECTED_MODULES.length} entries`);
  } else {
    EXPECTED_MODULES.forEach(([id, number, title], i) => {
      const entry = course.modules[i] || {};
      if (entry.id !== id) err('data/course.json', `modules[${i}].id must be "${id}"`);
      if (entry.number !== number) err('data/course.json', `modules[${i}].number must be ${number}`);
      if (entry.title !== title) err('data/course.json', `modules[${i}].title must be "${title}"`);
      if (!isStr(entry.shortTitle)) err('data/course.json', `modules[${i}].shortTitle required`);
      if (!isStr(entry.file)) err('data/course.json', `modules[${i}].file required`);
      if (!isStr(entry.blurb)) err('data/course.json', `modules[${i}].blurb required`);
    });
  }

  const seenIds = new Map();

  // modules
  for (const entry of course.modules || []) {
    if (!entry || !isStr(entry.file)) continue;
    if (!want(entry.id)) continue;
    const m = readJson(entry.file);
    if (!m) {
      if (STRICT) err(entry.file, 'missing module file');
      else warn(entry.file, 'missing module file (not built yet)');
      continue;
    }
    validateModule(entry.file, m, entry);
  }

  // questions
  const allQuestions = [];
  for (const rel of course.questionFiles || []) {
    if (typeof rel !== 'string') { err('data/course.json', 'questionFiles entries must be strings'); continue; }
    const base = path.basename(rel, '.json');
    if (!want(base)) continue;
    const expectedPrefix = base === 'q-paper-b' ? 'pb' : base === 'q-paper-c' ? 'pc' : base.replace('q-', '');
    const items = validateQuestionFile(rel, expectedPrefix);
    for (const q of items) {
      if (!q || !isStr(q.id)) continue;
      if (seenIds.has(q.id)) err(rel, `duplicate question id "${q.id}" also in ${seenIds.get(q.id)}`);
      else seenIds.set(q.id, rel);
      allQuestions.push({ rel, q });
    }
  }

  // paper completeness + marks
  for (const [base, spec] of Object.entries(PAPER_SPECS)) {
    const rel = `data/questions/${base}.json`;
    const items = allQuestions.filter((x) => x.rel === rel).map((x) => x.q);
    if (items.length === 0) continue;
    const ids = new Set(items.map((q) => q.id));
    for (const rid of spec.requiredIds) if (!ids.has(rid)) err(rel, `missing required paper question "${rid}"`);
    const markOf = (id) => (items.find((q) => q.id === id) || {}).marks;
    for (let i = 1; i <= 10; i++) if (markOf(`${spec.idPrefix}-mcq-${String(i).padStart(2, '0')}`) !== 2) err(rel, `${spec.idPrefix}-mcq-${String(i).padStart(2, '0')}: marks must be 2`);
    for (let i = 1; i <= 5; i++) if (markOf(`${spec.idPrefix}-tf-${String(i).padStart(2, '0')}`) !== 2) err(rel, `${spec.idPrefix}-tf-${String(i).padStart(2, '0')}: marks must be 2`);
    for (let i = 1; i <= 5; i++) if (markOf(`${spec.idPrefix}-calc-${String(i).padStart(2, '0')}`) !== spec.marks.calc[i - 1]) err(rel, `${spec.idPrefix}-calc-${String(i).padStart(2, '0')}: marks must be ${spec.marks.calc[i - 1]}`);
    for (let i = 1; i <= 3; i++) if (markOf(`${spec.idPrefix}-code-${String(i).padStart(2, '0')}`) !== 5) err(rel, `${spec.idPrefix}-code-${String(i).padStart(2, '0')}: marks must be 5`);
    for (let i = 1; i <= 2; i++) if (markOf(`${spec.idPrefix}-int-${String(i).padStart(2, '0')}`) !== 10) err(rel, `${spec.idPrefix}-int-${String(i).padStart(2, '0')}: marks must be 10`);
    const total = items.reduce((s, q) => s + (isNum(q.marks) ? q.marks : 0), 0);
    if (items.length && total !== 100) err(rel, `paper total is ${total}, must be 100`);
  }

  // exams
  const examDir = path.join(ROOT, 'data/exams');
  if (fs.existsSync(examDir)) {
    for (const f of fs.readdirSync(examDir).filter((x) => x.endsWith('.json'))) {
      const rel = `data/exams/${f}`;
      const exam = readJson(rel);
      if (!exam || !isObj(exam)) continue;
      for (const fld of ['id', 'title', 'subtitle']) if (!isStr(exam[fld])) err(rel, `${fld} required`);
      if (!isInt(exam.durationMinutes) || exam.durationMinutes < 10) err(rel, 'durationMinutes must be an integer ≥10');
      if (!isInt(exam.totalMarks)) err(rel, 'totalMarks must be an integer');
      if (!Array.isArray(exam.sections) || exam.sections.length < 2) err(rel, 'sections required');
      else {
        let sum = 0;
        exam.sections.forEach((s, si) => {
          if (!isStr(s.title)) err(rel, `sections[${si}].title required`);
          if (!Array.isArray(s.questionIds) || s.questionIds.length < 1) err(rel, `sections[${si}].questionIds required`);
          else s.questionIds.forEach((qid) => {
            const found = allQuestions.find((x) => x.q.id === qid);
            if (!found) {
              if (STRICT) err(rel, `sections[${si}]: unknown question id "${qid}"`);
              else warn(rel, `sections[${si}]: question "${qid}" not loaded yet`);
            } else if (found.rel !== `data/questions/${exam.id.startsWith('paper-b') ? 'q-paper-b' : 'q-paper-c'}.json`) {
              warn(rel, `sections[${si}]: "${qid}" comes from ${found.rel}`);
            } else sum += found.q.marks || 0;
          });
        });
        if (sum > 0 && sum !== exam.totalMarks) err(rel, `section marks sum to ${sum}, totalMarks is ${exam.totalMarks}`);
      }
    }
  }
}

// ---------------------------------------------------------------- report
const uniq = (arr) => [...new Set(arr)];
if (errors.length) {
  console.log(`\n✗ ${uniq(errors).length} ERROR(s)`);
  for (const e of uniq(errors)) console.log('  ERROR ' + e);
}
if (warnings.length) {
  console.log(`\n⚠ ${uniq(warnings).length} warning(s)`);
  for (const w of uniq(warnings).slice(0, 80)) console.log('  WARN  ' + w);
  if (uniq(warnings).length > 80) console.log(`  … ${uniq(warnings).length - 80} more`);
}
if (!errors.length) console.log(`\n✓ validation passed (${warnings.length} warnings)\n`);
process.exit(errors.length ? 1 : 0);
