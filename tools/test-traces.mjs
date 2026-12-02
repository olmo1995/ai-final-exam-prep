#!/usr/bin/env node
/**
 * Correctness tests for the visual trace generators + trace data.
 *   node tools/test-traces.mjs
 * Asserts the official answer keys and the pedagogical claims of the demo traces.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Traces = require('../assets/traces.js');
const ROOT = process.cwd();
const DIR = path.join(ROOT, 'data/traces');
let pass = 0;
const fails = [];
const ok = (cond, name, detail = '') => {
  if (cond) { pass++; console.log('PASS  ' + name + (detail ? ' — ' + detail : '')); }
  else { fails.push(name + (detail ? ' — ' + detail : '')); console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
};

const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const scenarios = {};
for (const entry of index.traces) {
  const abs = path.join(ROOT, entry.file);
  ok(fs.existsSync(abs), 'file exists: ' + entry.id);
  if (!fs.existsSync(abs)) continue;
  const scn = JSON.parse(fs.readFileSync(abs, 'utf8'));
  scenarios[entry.id] = scn;
  ok(scn.id === entry.id, 'index/file id match: ' + entry.id);
  ok(Object.keys(scn.heuristic || {}).length > 0 || scn.kind === 'tree' || scn.method !== 'astar', 'astar has heuristic: ' + entry.id);
  let built;
  try { built = Traces.build(scn); } catch (e) { ok(false, 'builds: ' + entry.id, e.message); continue; }
  ok(Array.isArray(built.steps) && built.steps.length >= 4, 'builds with steps: ' + entry.id, built.steps ? built.steps.length + ' steps' : '');
  ok(built.steps.every((s, i) => s.i === i), 'steps indexed: ' + entry.id);
  if (scn.kind !== 'code') ok(built.steps.every((s) => typeof s.narrationKey === 'string' && s.narrationKey.length > 0), 'every step has narrationKey: ' + entry.id);
  if (scn.kind === 'code') ok(built.steps.every((s) => s.narration && s.narration.en && s.narration.es), 'every authored code step has bilingual narration: ' + entry.id);
  if (scn.kind !== 'code') ok(built.steps.every((s) => Array.isArray(s.calc)), 'every step has calc list: ' + entry.id);
}

// ---- admissibility + consistency of every A* heuristic
function distances(scn) {
  const adj = new Map();
  (scn.graph.nodes || []).forEach((n) => adj.set(n.id, []));
  (scn.graph.edges || []).forEach((e) => { adj.get(e.a).push([e.b, e.cost]); adj.get(e.b).push([e.a, e.cost]); });
  const dist = new Map([[scn.goal, 0]]);
  const queue = [[0, scn.goal]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, id] = queue.shift();
    if (dist.get(id) < d) continue;
    for (const [to, c] of adj.get(id) || []) {
      if (d + c < (dist.get(to) ?? Infinity)) { dist.set(to, d + c); queue.push([d + c, to]); }
    }
  }
  return dist;
}
for (const [id, scn] of Object.entries(scenarios)) {
  if (scn.kind !== 'search' || scn.method !== 'astar') continue;
  const dist = distances(scn);
  let adm = true, cons = true;
  for (const n of scn.graph.nodes) {
    const h = scn.heuristic[n.id];
    if (h > dist.get(n.id)) adm = false;
  }
  scn.graph.edges.forEach((e) => {
    if (scn.heuristic[e.a] > e.cost + scn.heuristic[e.b]) cons = false;
    if (scn.heuristic[e.b] > e.cost + scn.heuristic[e.a]) cons = false;
  });
  ok(adm, 'admissible heuristic: ' + id);
  ok(cons, 'consistent heuristic: ' + id);
}

const s = (id) => scenarios[id];
const expectSearch = (id, { cost, path: p, edges, expanded, letters }) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const res = Traces.build(scn);
  const a = res.answer;
  ok(a.found === true, id + ': reaches the goal');
  if (cost !== undefined) ok(Math.abs(a.cost - cost) < 1e-9, id + ': total cost ' + cost, 'got ' + a.cost);
  if (p) ok(JSON.stringify(a.path) === JSON.stringify(p), id + ': path ' + p.join('–'), 'got ' + (a.path || []).join('–'));
  if (edges !== undefined) ok(a.edges === edges, id + ': edges ' + edges, 'got ' + a.edges);
  if (expanded !== undefined) ok(a.expanded === expanded, id + ': expanded nodes ' + expanded, 'got ' + a.expanded);
  if (letters) {
    const pick = res.steps.find((x) => x.kind === 'routePick');
    const front = res.steps.find((x) => x.kind === 'frontierPick');
    if (letters.route) ok(pick && pick.route === letters.route, id + ': route pick ' + letters.route, pick ? 'got ' + pick.route : 'no routePick step');
    if (letters.frontier) ok(front && front.node === letters.frontier, id + ': expand first ' + letters.frontier, front ? 'got ' + front.node : 'no frontierPick step');
  }
};

// Paper B §III.1 / Paper C §III.1 — UCS routes 8/9/7 → P3
expectSearch('search-ucs-paper-b', { cost: 7, path: ['S', 'C', 'F', 'G'], letters: { route: 'P3' } });
expectSearch('search-ucs-paper-c', { cost: 7, path: ['S', 'C', 'F', 'G'], letters: { route: 'P3' } });
// Paper B §III.2 / Paper C §III.2 — A* f values, expand B first
expectSearch('search-astar-paper-b', { cost: 7, path: ['S', 'C', 'F', 'G'], letters: { frontier: 'B' } });
expectSearch('search-astar-paper-c', { cost: 7, path: ['S', 'C', 'F', 'G'], letters: { frontier: 'B' } });
const astarB = s('search-astar-paper-b') && Traces.build(s('search-astar-paper-b')).steps.filter((x) => x.kind === 'frontierCalc');
ok(!!astarB && astarB.length === 3 && astarB[0].f === 8 && astarB[1].f === 7 && astarB[2].f === 8, 'Paper B A* frontier f = 8 / 7 / 8', astarB ? astarB.map((x) => x.f).join(' / ') : '');
const astarC = s('search-astar-paper-c') && Traces.build(s('search-astar-paper-c')).steps.filter((x) => x.kind === 'frontierCalc');
ok(!!astarC && astarC[0].f === 9 && astarC[1].f === 7 && astarC[2].f === 8, 'Paper C A* frontier f = 9 / 7 / 8', astarC ? astarC.map((x) => x.f).join(' / ') : '');
// A* paper traces: Part 1 and Part 2 must agree (first expansion = B, f = 6)
const firstPop = (id) => Traces.build(s(id)).steps.filter((x) => x.kind === 'pop' && x.node !== s(id).start)[0];
const popB = firstPop('search-astar-paper-b');
ok(!!popB && popB.node === 'B' && popB.f === 6, 'A* Paper B: Part 2 first pop is B with f = 6', popB ? popB.node + ' f=' + popB.f : 'no pop');
const popC = firstPop('search-astar-paper-c');
ok(!!popC && popC.node === 'B' && popC.f === 6, 'A* Paper C: Part 2 first pop is B with f = 6', popC ? popC.node + ' f=' + popC.f : 'no pop');
// ties are narrated in the pop step
ok(Traces.build(s('search-astar-paper-b')).steps.some((x) => x.kind === 'pop' && x.tieIds && x.tieIds.length > 0), 'A* Paper B narrates frontier ties', '');
ok(Traces.build(s('search-ucs-paper-b')).steps.some((x) => x.kind === 'pop' && x.tieIds && x.tieIds.length > 0), 'UCS Paper B narrates frontier ties', '');
// no duplicated frontier entries after a relaxation; no stale duplicate at the answer step
let dupFrontier = null;
for (const [id, scn] of Object.entries(scenarios)) {
  if (scn.kind !== 'search') continue;
  const built = Traces.build(scn);
  const bad = built.steps.find((st) => st.state && st.state.frontier && new Set(st.state.frontier.map((e) => e.id)).size !== st.state.frontier.length);
  if (bad) { dupFrontier = id + ' step ' + (bad.i + 1); break; }
}
ok(!dupFrontier, 'no duplicated frontier entries in any search trace', dupFrontier || '');
// skip narration distinguishes closed nodes from frontier nodes
let skipKeys = new Set();
for (const [id, scn] of Object.entries(scenarios)) {
  if (scn.kind !== 'search') continue;
  Traces.build(scn).steps.forEach((x) => { if (x.kind === 'skip') skipKeys.add(x.narrationKey); });
}
ok(skipKeys.size >= 1 && [...skipKeys].every((k) => ['trace.skip.closed', 'trace.skip.frontier'].includes(k)), 'skip steps use closed/frontier narration', [...skipKeys].join(', '));

// demos — the contrast claims
expectSearch('search-bfs-demo', { cost: 2, path: ['S', 'A', 'G'], edges: 2 });
expectSearch('search-dfs-demo', { cost: 4, path: ['S', 'B', 'C', 'D', 'G'], edges: 4 });
expectSearch('search-ucs-demo', { cost: 6, path: ['S', 'A', 'B', 'G'], expanded: 5 });
expectSearch('search-astar-demo', { cost: 6, path: ['S', 'A', 'B', 'G'], expanded: 4 });

// ---- trees
const expectTree = (id, { value, choice, pruned }) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const res = Traces.build(scn);
  ok(res.answer.value === value, id + ': root value ' + value, 'got ' + res.answer.value);
  if (choice) ok(new RegExp(choice, 'i').test(JSON.stringify(res.answer.choice)), id + ': choice matches /' + choice + '/', 'got ' + JSON.stringify(res.answer.choice));
  if (pruned !== undefined) ok(res.answer.pruned === pruned, id + ': pruned leaves ' + pruned, 'got ' + res.answer.pruned);
};
expectTree('tree-minimax-paper-b', { value: 4, choice: 'north' });
expectTree('tree-minimax-paper-c', { value: 6, choice: 'building' });
expectTree('tree-alphabeta-paper-b', { value: 4, choice: 'north', pruned: 1 });
expectTree('tree-alphabeta-demo', { value: 5, pruned: 1 });

// ---- comparison (arena) sanity: same map, different methods
const ucsDemo = s('search-ucs-demo');
if (ucsDemo) {
  const bfs = Traces.analyze(ucsDemo, 'bfs');
  const ucs = Traces.analyze(ucsDemo, 'ucs');
  const astar = ucsDemo.heuristic ? Traces.analyze(ucsDemo, 'astar') : null;
  ok(bfs.answer.cost === 10, 'arena: BFS returns the fewest-edges route with cost 10', 'got ' + bfs.answer.cost);
  ok(ucs.answer.cost === 6, 'arena: UCS returns the cheapest route with cost 6', 'got ' + ucs.answer.cost);
  if (astar) ok(astar.answer.expanded < ucs.answer.expanded, 'arena: A* expands fewer nodes than UCS', astar.answer.expanded + ' < ' + ucs.answer.expanded);
}


// ---- phase 2: Bayes + expected utility
const expectProb = (id, { posterior, eus, best, tol = 0.002 }) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const res = Traces.build(scn);
  const a = res.answer;
  ok(Math.abs(a.posterior - posterior) <= tol, id + ': posterior P(H|E) = ' + posterior, 'got ' + a.posterior);
  Object.keys(eus).forEach((k) => ok(Math.abs(a.eus[k] - eus[k]) <= 0.01, id + ': EU(' + k + ') = ' + eus[k], 'got ' + a.eus[k]));
  ok(a.best === best, id + ': best action is ' + best, 'got ' + a.best);
  ok(res.steps.some((x) => x.kind === 'probPosterior'), id + ': Bayes posterior step present');
  ok(res.steps.some((x) => x.kind === 'probChoice'), id + ': decision step present');
};
expectProb('prob-bayes-paper-b', { posterior: 0.6, eus: { outdoor: 5.8, corridor: 7.2 }, best: 'corridor' });
expectProb('prob-bayes-paper-c', { posterior: 0.6667, eus: { outdoor: 5, corridor: 6.6667 }, best: 'corridor' });
{
  const a = Traces.build(s('prob-bayes-paper-c')).answer;
  ok(Math.abs(a.eus.outdoor - 5) < 1e-9, 'prob-bayes-paper-c: EU(outdoor) is exactly 5 (official key)', 'got ' + a.eus.outdoor);
}

// ---- phase 2: logistic regression
const expectLogistic = (id, { w, b, direction }) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const a = Traces.build(scn).answer;
  ok(Math.abs(a.w - w) < 1e-4, id + ': updated w = ' + w, 'got ' + a.w);
  ok(Math.abs(a.b - b) < 1e-4, id + ': updated b = ' + b, 'got ' + a.b);
  ok(a.direction === direction, id + ': probability goes ' + direction, 'got ' + a.direction);
  ok(a.newP >= 0 && a.newP <= 1, id + ': new probability in [0,1]', 'got ' + a.newP);
};
expectLogistic('logistic-paper-b', { w: -0.1396, b: -0.0599, direction: 'down' });
expectLogistic('logistic-paper-c', { w: 0.3708, b: 0.0354, direction: 'up' });

// ---- phase 2: Q-learning
const expectQ = (id, { target, Q, direction }) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const a = Traces.build(scn).answer;
  ok(Math.abs(a.target - target) < 1e-9, id + ': TD target = ' + target, 'got ' + a.target);
  ok(Math.abs(a.Q - Q) < 1e-9, id + ': updated Q = ' + Q, 'got ' + a.Q);
  ok(a.direction === direction, id + ': Q goes ' + direction, 'got ' + a.direction);
};
expectQ('qlearn-paper-b', { target: 6.0, Q: 2.625, direction: 'up' });
expectQ('qlearn-paper-c', { target: 4.0, Q: 3.5, direction: 'up' });

// ---- phase 2: Python code traces
const EXPECTED_CODE = {
  'code-rule-paper-b': ['move', 'charge'],
  'code-rule-paper-c': ['stop', 'charge'],
  'code-eu-paper-b': ['5.8 7.2'],
  'code-astar-paper-c': ["{'A': 7, 'B': 6, 'C': 7}", 'B'],
  'code-qlearn-paper-b': ['6.0 2.625'],
  'code-qlearn-paper-c': ['4.0 3.5'],
};
Object.entries(EXPECTED_CODE).forEach(([id, expected]) => {
  const scn = s(id);
  if (!scn) return ok(false, 'missing scenario ' + id);
  const built = Traces.build(scn);
  ok(JSON.stringify(built.answer.output) === JSON.stringify(expected), id + ': printed output matches the exam key', JSON.stringify(built.answer.output));
  ok(built.steps.length >= 8, id + ': step-by-step trace is detailed', built.steps.length + ' steps');
  const lines = String(scn.code).split('\n').length;
  const badLine = built.steps.find((x) => !Number.isInteger(x.line) || x.line < 1 || x.line > lines);
  ok(!badLine, id + ': every step highlights a real code line');
  const last = built.steps[built.steps.length - 1];
  ok(JSON.stringify(last.output) === JSON.stringify(expected), id + ': last step shows the final output');
  ok(built.steps.every((x) => x.narration && x.narration.en && x.narration.es), id + ': every step has bilingual narration');
});


// ---- phase 3: rules & planning
const i18nSrc = fs.readFileSync("assets/i18n.js", "utf8");
let missingKey = null;
for (const [id, scn] of Object.entries(scenarios)) {
  if (scn.kind === "code") continue;
  const built = Traces.build(scn);
  for (const st of built.steps) {
    if (scn.kind !== "code" && st.narrationKey && !i18nSrc.includes("'" + st.narrationKey + "'")) { missingKey = id + ": " + st.narrationKey; break; }
    (st.calc || []).forEach((c) => { if (c.labelKey && !i18nSrc.includes("'" + c.labelKey + "'")) missingKey = id + ": " + c.labelKey; });
  }
  if (missingKey) break;
}
ok(!missingKey, "every generated narration/calc key exists in the EN/ES dictionary", missingKey || "all present");

const rulesB = s("rules-forward-paper-b");
if (!rulesB) ok(false, "rules-forward-paper-b exists");
else {
  const built = Traces.build(rulesB);
  ok(built.steps.some((x) => x.kind === "ruleCheck"), "rules trace shows condition checks");
  ok(built.steps.some((x) => x.kind === "ruleFire"), "rules trace fires at least one rule");
  ok(built.steps[built.steps.length - 1].kind === "rulesDone", "rules trace ends with the chaining result");
  ok((built.answer.fired || []).length >= 1 && (built.answer.actions || []).length >= 1, "rules trace infers at least one action", JSON.stringify(built.answer.fired));
}
const rulesC = s("rules-forward-paper-c");
if (!rulesC) ok(false, "rules-forward-paper-c exists");
else {
  const built = Traces.build(rulesC);
  ok((built.answer.fired || []).length >= 1, "Paper C rules trace fires rules", JSON.stringify(built.answer.fired));
  ok(built.steps.length >= 6, "Paper C rules trace is detailed", built.steps.length + " steps");
}
const plan = s("planning-deliver-paper-b");
if (!plan) ok(false, "planning-deliver-paper-b exists");
else {
  const built = Traces.build(plan);
  ok(built.answer.goalMet === true, "planning trace reaches the goal");
  ok(JSON.stringify(built.answer.plan.map((x) => x.en || x)) .length > 0 && (built.answer.plan || []).length === (plan.plan || []).length, "planning trace executes the whole plan", (built.answer.plan || []).length + " actions");
  ok(built.steps.some((x) => x.kind === "planCheck") && built.steps.some((x) => x.kind === "planAct"), "planning trace shows preconditions and effects");
  const last = built.steps[built.steps.length - 1];
  ok(last.kind === "planDone", "planning trace ends with the goal result");
}


// ---- phase 3 review regressions
const astarDemo = s("search-astar-demo");
if (astarDemo) {
  ["bfs", "dfs", "ucs", "astar"].forEach((m) => {
    const clone = JSON.parse(JSON.stringify(astarDemo));
    clone.method = m;
    const a = Traces.build(clone).answer;
    ok(Number.isInteger(a.edges), "arena " + m + ": answer has an integer edge count", "got " + a.edges);
  });
  const ucs = Traces.analyze(astarDemo, "ucs").answer;
  ok(ucs.edges === 3 && ucs.cost === 6, "arena UCS: S-A-B-G is 3 edges and cost 6", ucs.edges + " edges / cost " + ucs.cost);
}
["search-astar-paper-b", "search-astar-paper-c"].forEach((id) => {
  if (!s(id)) return;
  const a = Traces.build(s(id)).answer;
  ok(a.edges === (a.path || []).length - 1, id + ": edge count matches the path", "edges=" + a.edges);
});
// planning: default goal = last action's effects; explicit goal can fail
const planScn = s("planning-deliver-paper-b");
if (planScn) {
  const built = Traces.build(planScn);
  const last = built.steps[built.steps.length - 1];
  const facts = new Set(last.state.facts);
  ok(facts.has("delivered") && facts.has("at_classroom"), "planning: final state reaches the goal facts", JSON.stringify(Array.from(facts)));
  ok(!facts.has("package_at_library") && !facts.has("has_package"), "planning: effects remove superseded facts", JSON.stringify(Array.from(facts)));
  const onlyPick = JSON.parse(JSON.stringify(planScn));
  onlyPick.plan = ["pick"];
  delete onlyPick.goal;
  const pickBuilt = Traces.build(onlyPick);
  ok(pickBuilt.answer.goalMet === true, "planning: goal defaults to the last action's effects");
  const onlyPick2 = JSON.parse(JSON.stringify(onlyPick));
  onlyPick2.goal = ["delivered"];
  ok(Traces.build(onlyPick2).answer.goalMet === false, "planning: an unmet explicit goal is reported as not reached");
}

if (fails.length) {
  console.log(`\n✗ ${fails.length} failing check(s)`);
  fails.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log(`\n✓ all ${pass} trace checks passed\n`);
