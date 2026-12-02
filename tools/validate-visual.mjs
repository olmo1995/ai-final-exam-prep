#!/usr/bin/env node
/**
 * Validator for the visual-learning layer.
 *   node tools/validate-visual.mjs
 * Exit code 0 = no errors. Warnings never fail.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];
const err = (f, m) => errors.push(`${f}: ${m}`);
const warn = (f, m) => warnings.push(`${f}: ${m}`);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const readJson = (rel) => {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  try { return JSON.parse(fs.readFileSync(abs, 'utf8')); } catch (e) { err(rel, `invalid JSON: ${e.message}`); return null; }
};
const MODULES = Array.from({ length: 12 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`);
const bi = (rel, where, v) => {
  if (!isObj(v)) return err(rel, `${where} must be {en,es}`);
  if (!isStr(v.en)) err(rel, `${where}.en required`);
  if (!isStr(v.es)) err(rel, `${where}.es required`);
};
const biList = (rel, where, v, min = 1, max = 20) => {
  if (!Array.isArray(v)) return err(rel, `${where} must be an array`);
  if (v.length < min || v.length > max) err(rel, `${where} length must be ${min}–${max}`);
  v.forEach((s, i) => (typeof s === 'string' && s.trim() ? null : err(rel, `${where}[${i}] must be a string`)));
};

// ------------------------------------------------------------------ question ids
const qids = new Set();
const qDir = path.join(ROOT, 'data/questions');
if (fs.existsSync(qDir)) {
  for (const f of fs.readdirSync(qDir).filter((x) => x.endsWith('.json'))) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(qDir, f), 'utf8'));
      (d.items || []).forEach((q) => q.id && qids.add(q.id));
    } catch (e) { /* main validator reports */ }
  }
}

// ------------------------------------------------------------------ trace files
const TRACE_DIR = 'data/traces';
const traceFiles = new Set();
const traceIds = new Map();
if (!fs.existsSync(path.join(ROOT, TRACE_DIR))) {
  warn(TRACE_DIR, 'directory not created yet');
} else {
  for (const f of fs.readdirSync(path.join(ROOT, TRACE_DIR)).filter((x) => x.endsWith('.json') && x !== 'index.json')) {
    const rel = `${TRACE_DIR}/${f}`;
    traceFiles.add(rel);
    const t = readJson(rel);
    if (!t) continue;
    if (!isStr(t.id)) err(rel, 'id required');
    else if (t.id !== f.replace(/\.json$/, '')) err(rel, `id "${t.id}" must equal file name`);
    if (traceIds.has(t.id)) err(rel, `duplicate trace id "${t.id}"`);
    if (isStr(t.id)) traceIds.set(t.id, rel);
    if (!['search', 'tree', 'prob', 'logistic', 'qlearn', 'code', 'rules', 'planning'].includes(t.kind)) err(rel, 'unknown kind');
    if (t.alsoModules !== undefined) {
      if (!Array.isArray(t.alsoModules)) err(rel, 'alsoModules must be an array');
      else t.alsoModules.forEach((m) => { if (!MODULES.includes(m)) err(rel, 'unknown alsoModules entry ' + m); if (m === t.module) warn(rel, 'alsoModules repeats the primary module'); });
    }
    if (!MODULES.includes(t.module)) err(rel, 'module must be m01…m12');
    bi(rel, 'title', t.title);
    bi(rel, 'subtitle', t.subtitle);
    // Search scenarios: `goal` is the goal NODE ID (string) and `question` is the optional bilingual task text.
    // Tree scenarios: `goal` is the bilingual task text (there is no goal node id).
    if (t.kind === 'search') {
      if (!isStr(t.goal)) err(rel, 'goal must be the goal node id (string)');
      if (t.question !== undefined) bi(rel, 'question', t.question);
    } else if (t.kind === 'tree' && t.goal !== undefined) {
      bi(rel, 'goal', t.goal);
    }
    if (t.assumptions !== undefined) {
      if (!Array.isArray(t.assumptions)) err(rel, 'assumptions must be an array');
      else t.assumptions.forEach((a, i) => bi(rel, `assumptions[${i}]`, a));
    }
    if (t.questionIds !== undefined) {
      if (!Array.isArray(t.questionIds)) err(rel, 'questionIds must be an array');
      else t.questionIds.forEach((qid) => { if (!qids.has(qid)) warn(rel, `questionId "${qid}" not found in data/questions`); });
    }
    if (t.papers !== undefined && !Array.isArray(t.papers)) err(rel, 'papers must be an array');

    if (t.kind === 'search') {
      if (!['bfs', 'dfs', 'ucs', 'astar'].includes(t.method)) err(rel, 'search method must be bfs|dfs|ucs|astar');
      const g = t.graph;
      if (!isObj(g) || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) { err(rel, 'graph.nodes/edges required'); continue; }
      const nodeIds = new Set();
      g.nodes.forEach((n, i) => {
        if (!isObj(n) || !isStr(n.id)) return err(rel, `graph.nodes[${i}].id required`);
        if (nodeIds.has(n.id)) err(rel, `duplicate node "${n.id}"`);
        nodeIds.add(n.id);
        if (!isNum(n.x) || n.x < 0 || n.x > 1000) err(rel, `node ${n.id}: x must be 0–1000`);
        if (!isNum(n.y) || n.y < 0 || n.y > 620) err(rel, `node ${n.id}: y must be 0–620`);
      });
      const edgeSet = new Map();
      g.edges.forEach((e, i) => {
        if (!isObj(e) || !isStr(e.a) || !isStr(e.b)) return err(rel, `graph.edges[${i}] needs a and b`);
        if (!nodeIds.has(e.a) || !nodeIds.has(e.b)) err(rel, `edge ${e.a}-${e.b} references unknown node`);
        if (e.a === e.b) err(rel, `edge ${e.a}-${e.b} is a self-loop`);
        if (!isNum(e.cost) || e.cost <= 0) err(rel, `edge ${e.a}-${e.b}: cost must be a positive number`);
        const k = [e.a, e.b].sort().join('|');
        if (edgeSet.has(k)) err(rel, `duplicate edge ${e.a}-${e.b}`);
        edgeSet.set(k, e.cost);
      });
      if (!nodeIds.has(t.start)) err(rel, 'start node does not exist');
      if (!nodeIds.has(t.goal)) err(rel, 'goal node does not exist');
      const edgeCost = (a, b) => edgeSet.get([a, b].sort().join('|'));
      if (t.routes !== undefined) {
        if (!Array.isArray(t.routes) || t.routes.length < 1) err(rel, 'routes must be a non-empty array');
        else t.routes.forEach((r, ri) => {
          if (!isObj(r) || !isStr(r.id) || !Array.isArray(r.nodes) || !Array.isArray(r.costs)) return err(rel, `routes[${ri}] needs id, nodes, costs`);
          if (r.costs.length !== r.nodes.length - 1) err(rel, `routes[${ri}]: costs length must be nodes-1`);
          r.nodes.forEach((n, i) => { if (!nodeIds.has(n)) err(rel, `routes[${ri}] unknown node ${n}`); });
          r.nodes.slice(0, -1).forEach((n, i) => {
            const c = edgeCost(n, r.nodes[i + 1]);
            if (c === undefined) err(rel, `routes[${ri}]: edge ${n}-${r.nodes[i + 1]} does not exist`);
            else if (isNum(r.costs[i]) && Math.abs(c - r.costs[i]) > 1e-9) err(rel, `routes[${ri}]: cost ${r.costs[i]} does not match edge cost ${c}`);
          });
        });
      }
      if (t.method === 'astar' || t.frontierExercise !== undefined) {
        if (!isObj(t.heuristic)) err(rel, 'astar trace needs heuristic map');
        else {
          Object.keys(t.heuristic).forEach((k) => {
            if (!nodeIds.has(k)) err(rel, `heuristic key "${k}" is not a node`);
            if (!isNum(t.heuristic[k]) || t.heuristic[k] < 0) err(rel, `heuristic["${k}"] must be a non-negative number`);
          });
          if (isNum(t.heuristic[t.goal]) && t.heuristic[t.goal] !== 0) err(rel, 'h(goal) must be 0');
        }
        if (t.frontierExercise !== undefined) {
          if (!Array.isArray(t.frontierExercise) || t.frontierExercise.length < 2) err(rel, 'frontierExercise must have ≥2 nodes');
          else t.frontierExercise.forEach((f, i) => {
            if (!isObj(f) || !isStr(f.node) || !isNum(f.g) || !isNum(f.h)) err(rel, `frontierExercise[${i}] needs node,g,h`);
            else if (!nodeIds.has(f.node)) err(rel, `frontierExercise[${i}] unknown node ${f.node}`);
          });
        }
      }
    }

    if (t.kind === 'rules') {
      const ids = new Set();
      if (!Array.isArray(t.facts) || t.facts.length < 2) err(rel, 'rules need 2–8 facts');
      else t.facts.forEach((f, i) => {
        if (!isObj(f) || !isStr(f.id)) return err(rel, 'facts[' + i + '].id required');
        if (ids.has(f.id)) err(rel, 'duplicate fact ' + f.id);
        ids.add(f.id);
        bi(rel, 'facts[' + i + '].label', f.label);
        if (typeof f.initial !== 'boolean') err(rel, 'facts[' + i + '].initial must be boolean');
      });
      if (!Array.isArray(t.rules) || t.rules.length < 2) err(rel, 'rules need 2–6 rules');
      else t.rules.forEach((rl, i) => {
        if (!isObj(rl) || !isStr(rl.id)) return err(rel, 'rules[' + i + '].id required');
        bi(rel, 'rules[' + i + '].label', rl.label);
        if (!Array.isArray(rl.if) || !rl.if.length) err(rel, 'rules[' + i + '].if required');
        else rl.if.forEach((fid) => { if (!ids.has(fid)) err(rel, 'rules[' + i + '] unknown condition fact ' + fid); });
        (rl.add || []).forEach((fid) => { if (!ids.has(fid)) warn(rel, 'rules[' + i + '] adds unknown fact ' + fid); });
        if (rl.action !== undefined) bi(rel, 'rules[' + i + '].action', rl.action);
      });
    }
    if (t.kind === 'planning') {
      const ids = new Set();
      if (!Array.isArray(t.facts) || t.facts.length < 3) err(rel, 'planning needs 3–8 facts');
      else t.facts.forEach((f, i) => {
        if (!isObj(f) || !isStr(f.id)) return err(rel, 'facts[' + i + '].id required');
        ids.add(f.id);
        bi(rel, 'facts[' + i + '].label', f.label);
        if (typeof f.initial !== 'boolean') err(rel, 'facts[' + i + '].initial must be boolean');
      });
      const aids = new Set();
      if (!Array.isArray(t.actions) || t.actions.length < 2) err(rel, 'planning needs 2–5 actions');
      else t.actions.forEach((a, i) => {
        if (!isObj(a) || !isStr(a.id)) return err(rel, 'actions[' + i + '].id required');
        aids.add(a.id);
        bi(rel, 'actions[' + i + '].label', a.label);
        (a.pre || []).forEach((fid) => { if (!ids.has(fid)) err(rel, 'actions[' + i + '] unknown precondition ' + fid); });
        (a.add || []).concat(a.del || []).forEach((fid) => { if (!ids.has(fid)) warn(rel, 'actions[' + i + '] unknown effect fact ' + fid); });
      });
      if (!Array.isArray(t.plan) || !t.plan.length) err(rel, 'plan array required');
      else t.plan.forEach((aid) => { if (!aids.has(aid)) err(rel, 'plan references unknown action ' + aid); });
      if (t.goal !== undefined) {
        if (!Array.isArray(t.goal)) err(rel, 'goal must be an array');
        else t.goal.forEach((fid) => { if (!ids.has(fid)) err(rel, 'goal unknown fact ' + fid); });
      }
    }
    if (t.kind === 'prob') {
      bi(rel, 'hypothesis', t.hypothesis);
      bi(rel, 'evidence', t.evidence);
      if (!isNum(t.prior) || t.prior <= 0 || t.prior >= 1) err(rel, 'prior must be a number in (0,1)');
      ['likelihoodGivenHyp', 'likelihoodGivenNotHyp'].forEach((k) => {
        if (!isNum(t[k]) || t[k] < 0 || t[k] > 1) err(rel, k + ' must be a number in [0,1]');
      });
      if (!Array.isArray(t.actions) || t.actions.length < 2) err(rel, 'prob needs at least two actions');
      else {
        const ids = new Set();
        t.actions.forEach((a, i) => {
          if (!isObj(a) || !isStr(a.id) || !isObj(a.label)) return err(rel, 'actions[' + i + '] needs id and bilingual label');
          if (ids.has(a.id)) err(rel, 'duplicate action id ' + a.id);
          ids.add(a.id);
          bi(rel, 'actions[' + i + '].label', a.label);
          if (!isNum(a.utilityIfHyp) || !isNum(a.utilityIfNotHyp)) err(rel, 'actions[' + i + '] needs numeric utilities');
        });
      }
      if (t.conclusion !== undefined) bi(rel, 'conclusion', t.conclusion);
    }
    if (t.kind === 'logistic' || t.kind === 'qlearn') {
      const need = t.kind === 'logistic' ? ['w', 'b', 'x', 'y', 'eta'] : ['Q', 'r', 'gamma', 'nextBest', 'alpha'];
      if (!isObj(t.params)) err(rel, 'params object required');
      else need.forEach((k) => { if (!isNum(t.params[k])) err(rel, 'params.' + k + ' must be a number'); });
    }
    if (t.kind === 'code') {
      if (!isStr(t.code)) err(rel, 'code string required');
      const lineCount = isStr(t.code) ? t.code.split('\n').length : 0;
      if (!Array.isArray(t.steps) || t.steps.length < 3) err(rel, 'code steps must have at least 3 entries');
      else {
        t.steps.forEach((st, i) => {
          if (!isObj(st)) return err(rel, 'steps[' + i + '] must be an object');
          if (!Number.isInteger(st.line) || st.line < 1 || st.line > lineCount) err(rel, 'steps[' + i + '].line must be 1..' + lineCount);
          if (!isObj(st.vars)) err(rel, 'steps[' + i + '].vars must be an object');
          if (!Array.isArray(st.output) || st.output.some((x) => typeof x !== 'string')) err(rel, 'steps[' + i + '].output must be an array of strings');
          bi(rel, 'steps[' + i + '].narration', st.narration);
        });
        const lastOutput = t.steps[t.steps.length - 1].output || [];
        if (!isObj(t.answer) || !Array.isArray(t.answer.output)) err(rel, 'answer.output required');
        else if (JSON.stringify(t.answer.output) !== JSON.stringify(lastOutput)) err(rel, 'answer.output must equal the output of the last step');
        if (t.answer && t.answer.explanation !== undefined) bi(rel, 'answer.explanation', t.answer.explanation);
      }
    }
    if (t.kind === 'tree') {
      if (!['minimax', 'alphabeta'].includes(t.method)) err(rel, 'tree method must be minimax|alphabeta');
      let leaves = 0;
      const walk = (n, depth, where) => {
        if (!isObj(n)) return err(rel, `${where} must be an object`);
        if (n.value !== undefined) {
          if (!Number.isInteger(n.value)) err(rel, `${where}.value must be an integer`);
          if (n.children !== undefined) err(rel, `${where} cannot have both value and children`);
          leaves++;
          if (!isObj(n.label)) bi(rel, `${where}.label`, n.label);
          return;
        }
        if (!Array.isArray(n.children) || n.children.length < 2 || n.children.length > 3) return err(rel, `${where}.children must have 2–3 children`);
        bi(rel, `${where}.label`, n.label);
        if (depth > 4) err(rel, `${where}: tree deeper than 4 levels`);
        n.children.forEach((c, i) => walk(c, depth + 1, `${where}.children[${i}]`));
      };
      if (!isObj(t.tree)) err(rel, 'tree required');
      else { walk(t.tree, 0, 'tree'); if (leaves > 16) err(rel, `too many leaves (${leaves} > 16)`); }
    }
  }
}

// ------------------------------------------------------------------ index
const idx = readJson(`${TRACE_DIR}/index.json`);
const indexIds = new Set();
if (idx) {
  if (!Array.isArray(idx.traces)) err(`${TRACE_DIR}/index.json`, 'traces array required');
  else idx.traces.forEach((e, i) => {
    const rel = `${TRACE_DIR}/index.json`;
    if (!isObj(e) || !isStr(e.id)) return err(rel, `traces[${i}].id required`);
    if (indexIds.has(e.id)) err(rel, `duplicate index id "${e.id}"`);
    indexIds.add(e.id);
    if (!isStr(e.file)) err(rel, `traces[${i}].file required`);
    else if (!fs.existsSync(path.join(ROOT, e.file))) warn(rel, `file "${e.file}" does not exist yet`);
    if (!MODULES.includes(e.module)) err(rel, `traces[${i}].module invalid`);
    if (!['search', 'tree', 'prob', 'logistic', 'qlearn', 'code', 'rules', 'planning'].includes(e.kind)) err(rel, `traces[${i}].kind invalid`);
    bi(rel, `traces[${i}].title`, e.title);
    bi(rel, `traces[${i}].subtitle`, e.subtitle);
    (e.questionIds || []).forEach((qid) => { if (!qids.has(qid)) warn(rel, `questionId "${qid}" not found`); });
  });
  for (const id of traceIds.keys()) if (!indexIds.has(id)) warn(`${TRACE_DIR}/index.json`, `trace "${id}" is missing from the index`);
  for (const id of indexIds) if (!traceIds.has(id)) warn(`${TRACE_DIR}/index.json`, `index lists "${id}" but no file has that id`);
}

// ------------------------------------------------------------------ concepts
const CONCEPTS = `data/visual-concepts.json`;
const concepts = readJson(CONCEPTS);
if (concepts) {
  const rel = CONCEPTS;
  if (!Array.isArray(concepts.glossary)) err(rel, 'glossary array required');
  else concepts.glossary.forEach((g, i) => { bi(rel, `glossary[${i}].term`, g.term); bi(rel, `glossary[${i}].definition`, g.definition); });
  const mc = concepts.methodComparison;
  if (!isObj(mc)) err(rel, 'methodComparison required');
  else {
    bi(rel, 'methodComparison.title', mc.title);
    biList(rel, 'methodComparison.head.en', mc.head && mc.head.en, 4, 6);
    biList(rel, 'methodComparison.head.es', mc.head && mc.head.es, 4, 6);
    if (!Array.isArray(mc.rows) || mc.rows.length !== 12) err(rel, 'methodComparison.rows must have exactly 12 rows');
    else {
      const order = ['BFS', 'DFS', 'UCS', 'A*', 'Minimax', 'Rules', 'Bayes', 'EU', 'Classification', 'Regression', 'Logistic', 'Q-learning'];
      mc.rows.forEach((r, i) => {
        if (!isObj(r)) return err(rel, `methodComparison.rows[${i}] invalid`);
        biList(rel, `rows[${i}].cells.en`, r.cells && r.cells.en, 4, 6);
        biList(rel, `rows[${i}].cells.es`, r.cells && r.cells.es, 4, 6);
        if (!order.some((o) => String(r.method || '').toLowerCase().includes(o.toLowerCase()))) warn(rel, `rows[${i}].method "${r.method}" is not in the expected order`);
      });
      if (mc.note !== undefined) bi(rel, 'methodComparison.note', mc.note);
    }
  }
  if (!Array.isArray(concepts.cards) || concepts.cards.length < 10 || concepts.cards.length > 16) err(rel, 'cards must have 10–16 entries');
  else concepts.cards.forEach((c, i) => {
    if (!isObj(c) || !isStr(c.id)) return err(rel, `cards[${i}].id required`);
    bi(rel, `cards[${i}].title`, c.title);
    bi(rel, `cards[${i}].summary`, c.summary);
    biList(rel, `cards[${i}].bullets.en`, c.bullets && c.bullets.en, 2, 6);
    biList(rel, `cards[${i}].bullets.es`, c.bullets && c.bullets.es, 2, 6);
    if (!Array.isArray(c.modules)) err(rel, `cards[${i}].modules must be an array`);
    else c.modules.forEach((m) => { if (!MODULES.includes(m)) err(rel, `cards[${i}] unknown module ${m}`); });
    (c.traces || []).forEach((id) => { if (!indexIds.has(id) && !traceIds.has(id)) warn(rel, `cards[${i}] unknown trace "${id}"`); });
    if (c.compare !== undefined) bi(rel, `cards[${i}].compare`, c.compare);
  });
}

// ------------------------------------------------------------------ module ES translations
const ES = 'data/i18n/modules.es.json';
const es = readJson(ES);
const course = readJson('data/course.json');
if (!es) {
  if (fs.existsSync(path.join(ROOT, ES))) err(ES, 'unreadable');
} else {
  if (!isObj(es.modules)) err(ES, 'modules object required');
  else {
    const fields = ['title', 'shortTitle', 'blurb', 'summary', 'sectionHeadings', 'learningGoals', 'examTips', 'commonTraps', 'checklist'];
    for (const mid of MODULES) {
      const tr = es.modules[mid];
      if (!tr) { err(ES, `missing module ${mid}`); continue; }
      const base = course && course.modules ? course.modules.find((m) => m.id === mid) : null;
      const en = readJson(`data/modules/${mid}.json`);
      fields.forEach((f) => {
        const v = tr[f];
        if (f === 'sectionHeadings') {
          if (!Array.isArray(v) || !en || v.length !== (en.sections || []).length) err(ES, `${mid}.sectionHeadings must match sections count`);
        } else if (['title', 'shortTitle', 'blurb', 'summary'].includes(f)) {
          if (!isStr(v)) err(ES, `${mid}.${f} must be a string`);
          if (f === 'title' && base && isStr(v) && v === base.title) warn(ES, `${mid}.title looks untranslated`);
        } else {
          const src = f === 'learningGoals' ? (en || {}).learningGoals : (en || {})[f];
          if (!Array.isArray(v)) err(ES, `${mid}.${f} must be an array`);
          else if (src && v.length !== src.length) err(ES, `${mid}.${f} length ${v.length} != English ${src.length}`);
        }
      });
    }
  }
}

const isArr = Array.isArray;
// ------------------------------------------------------------------ notes ES translation alignment
const notesFiles = ['data/i18n/notes-m01-m06.es.json', 'data/i18n/notes-m07-m12.es.json'];
const notesModules = {};
for (const rel of notesFiles) {
  if (!fs.existsSync(path.join(ROOT, rel))) { warn(rel, 'not created yet'); continue; }
  const doc = readJson(rel);
  if (!doc || !isObj(doc.modules)) { err(rel, 'root must be {version, modules}'); continue; }
  for (const [mid, tr] of Object.entries(doc.modules)) {
    if (!MODULES.includes(mid)) { err(rel, 'unknown module ' + mid); continue; }
    notesModules[mid] = tr;
    const en = readJson('data/modules/' + mid + '.json');
    if (!en) continue;
    if (!Array.isArray(tr.sections) || tr.sections.length !== en.sections.length) { err(rel, mid + ': sections count must equal ' + en.sections.length); continue; }
    tr.sections.forEach((sec, si) => {
      const enSec = en.sections[si];
      if (!Array.isArray(sec.blocks) || sec.blocks.length !== enSec.blocks.length) { err(rel, mid + ' section ' + (si + 1) + ': block count must equal ' + enSec.blocks.length); return; }
      sec.blocks.forEach((b, bi) => {
        const enB = enSec.blocks[bi];
        if (!isObj(b) || b.type !== enB.type) { err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': type must be ' + enB.type); return; }
        const sameLen = (a, c) => (Array.isArray(a) && Array.isArray(c) ? a.length === c.length : true);
        switch (b.type) {
          case 'p': if (!isStr(b.text)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': p.text required'); break;
          case 'list': case 'steps': if (!sameLen(b.items, enB.items)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': items count mismatch'); break;
          case 'table': if (!sameLen(b.head, enB.head) || !sameLen(b.rows, enB.rows) || (b.rows || []).some((r, ri) => !sameLen(r, enB.rows[ri]))) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': table shape mismatch'); break;
          case 'keyval': if (!sameLen(b.items, enB.items)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': keyval count mismatch'); break;
          case 'formula': if (!isStr(b.text)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': formula.text required'); break;
          case 'callout': if (!isStr(b.title) || !isStr(b.text)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': callout fields required'); break;
          case 'example': if (!isStr(b.title) || !isStr(b.body)) err(rel, mid + ' s' + (si + 1) + ' b' + (bi + 1) + ': example fields required'); break;
          case 'code': break;
        }
      });
    });
    if (!Array.isArray(tr.definitions) || tr.definitions.length !== (en.definitions || []).length) err(rel, mid + ': definitions count mismatch');
    else tr.definitions.forEach((d, i) => { if (!isStr(d.definition)) err(rel, mid + ' definition ' + i + ' needs definition'); });
    if (!Array.isArray(tr.formulas) || tr.formulas.length !== (en.formulas || []).length) err(rel, mid + ': formulas count mismatch');
    else tr.formulas.forEach((f, i) => { if (!isStr(f.name)) err(rel, mid + ' formula ' + i + ' needs name'); });
  }
}
for (const mid of MODULES) if (!notesModules[mid]) warn('data/i18n/notes-*.es.json', 'missing notes translation for ' + mid);
// cheat sheet alignment
const sheetEn = readJson('data/cheatsheet.json');
const sheetEs = readJson('data/i18n/cheatsheet.es.json');
if (!sheetEs) warn('data/i18n/cheatsheet.es.json', 'not created yet');
else if (sheetEn) {
  const rel = 'data/i18n/cheatsheet.es.json';
  if (!Array.isArray(sheetEs.sections) || sheetEs.sections.length !== (sheetEn.sections || []).length) err(rel, 'sections count mismatch');
  else sheetEs.sections.forEach((sec, si) => {
    const enSec = sheetEn.sections[si];
    if (sec.id !== enSec.id) err(rel, 'sections[' + si + '].id must be ' + enSec.id);
    if (!isStr(sec.title)) err(rel, 'sections[' + si + '].title required');
    if (!Array.isArray(sec.cards) || sec.cards.length !== (enSec.cards || []).length) err(rel, 'sections[' + si + '].cards count mismatch');
    else sec.cards.forEach((card, ci) => {
      if (!isStr(card.title)) err(rel, 'sections[' + si + '].cards[' + ci + '].title required');
      if (!Array.isArray(card.points) || card.points.length !== (enSec.cards[ci].points || []).length) err(rel, 'sections[' + si + '].cards[' + ci + '].points count mismatch');
    });
  });
  const mt = sheetEs.methodTable;
  if (!isObj(mt) || !isArr(mt.head) || mt.head.length !== (sheetEn.methodTable.head || []).length || !isArr(mt.rows) || mt.rows.length !== (sheetEn.methodTable.rows || []).length) err(rel, 'methodTable shape mismatch');
  if (!isArr(sheetEs.examPlan) || sheetEs.examPlan.length !== (sheetEn.examPlan || []).length) err(rel, 'examPlan length mismatch');
}

// ------------------------------------------------------------------ i18n key completeness
const i18nSrc = fs.readFileSync(path.join(ROOT, 'assets/i18n.js'), 'utf8');
const jsFiles = ['assets/app.js', 'assets/quiz.js', 'assets/visual.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));
const usedKeys = new Set();
for (const src of jsFiles) {
  for (const re of [/\bT\('([a-zA-Z0-9_.]+)'/g, /\bescT\('([a-zA-Z0-9_.]+)'/g]) {
    let m;
    while ((m = re.exec(src))) { if (!m[1].endsWith('.')) usedKeys.add(m[1]); }
  }
}
const missingKeys = [];
for (const key of usedKeys) {
  const count = (i18nSrc.match(new RegExp("'" + key.replace(/\./g, '\\.') + "'", 'g')) || []).length;
  if (count < 2) missingKeys.push(key + (count === 1 ? ' (one language only)' : ' (missing)'));
}
if (missingKeys.length) err('assets/i18n.js', 'missing EN/ES keys used by the UI: ' + missingKeys.join(', '));

// ------------------------------------------------------------------ report
const uniq = (a) => [...new Set(a)];
if (errors.length) {
  console.log(`\n✗ ${uniq(errors).length} ERROR(s)`);
  uniq(errors).forEach((e) => console.log('  ERROR ' + e));
}
if (warnings.length) {
  console.log(`\n⚠ ${uniq(warnings).length} warning(s)`);
  uniq(warnings).slice(0, 60).forEach((w) => console.log('  WARN  ' + w));
  if (uniq(warnings).length > 60) console.log(`  … ${uniq(warnings).length - 60} more`);
}
if (!errors.length) console.log(`\n✓ visual validation passed (${warnings.length} warnings)\n`);
process.exit(errors.length ? 1 : 0);
