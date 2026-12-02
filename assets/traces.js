/* ============================================================
   AI Final Exam — Study Hub · traces.js
   Deterministic trace generators for the visual guides.
   Pure data in, steps out — no DOM, no i18n, so it can be unit-tested.
   Exposes window.Traces.
   ============================================================ */
(function (root) {
  'use strict';

  const Traces = {};
  const NEG = -Infinity;
  const POS = Infinity;

  /* ---------------------------------------------------------- graph helpers */
  function buildGraph(scn) {
    const nodes = new Map();
    (scn.graph.nodes || []).forEach((n) => nodes.set(n.id, n));
    const adj = new Map();
    nodes.forEach((n, id) => adj.set(id, []));
    (scn.graph.edges || []).forEach((e) => {
      adj.get(e.a).push({ to: e.b, cost: e.cost });
      adj.get(e.b).push({ to: e.a, cost: e.cost });
    });
    adj.forEach((list) => list.sort((x, y) => x.to.localeCompare(y.to)));
    const costs = new Map();
    (scn.graph.edges || []).forEach((e) => costs.set([e.a, e.b].sort().join('|'), e.cost));
    return { nodes, adj, costs, edgeCost: (a, b) => costs.get([a, b].sort().join('|')) };
  }

  function pathCost(g, path) {
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) total += g.edgeCost(path[i], path[i + 1]) || 0;
    return total;
  }

  const hOf = (scn, id) => (scn.heuristic && scn.heuristic[id] != null ? scn.heuristic[id] : 0);

  function snapshotSearch(ctx, phase) {
    const { method, scn, frontier, visited, values, path, goalPath, current } = ctx;
    const ordered = method === 'bfs' || method === 'dfs'
      ? frontier.slice()
      : frontier.slice().sort((a, b) => (a.f - b.f) || (a.g - b.g) || a.id.localeCompare(b.id));
    if (method === 'dfs') ordered.reverse(); // top of stack first
    return {
      phase: phase || 'run',
      frontier: ordered.map((e) => ({ id: e.id, g: e.g, h: e.h, f: e.f, depth: e.depth })),
      visited: visited.slice(),
      current: current || null,
      goalPath: goalPath || null,
      values: JSON.parse(JSON.stringify(values)),
      path: JSON.parse(JSON.stringify(path || {})),
      depth: ctx.depth ? Object.assign({}, ctx.depth) : {},
      h: Object.assign({}, scn.heuristic || {}),
    };
  }

  /* ---------------------------------------------------------- part 1: exam calculations */
  function routeSteps(scn, method, steps) {
    if (!scn.routes || !scn.routes.length || (method !== 'ucs' && method !== 'astar')) return 0;
    const totals = scn.routes.map((r) => ({ id: r.id, nodes: r.nodes, sum: r.costs.join(' + '), total: r.costs.reduce((a, b) => a + b, 0) }));
    let best = totals[0];
    totals.forEach((t) => { if (t.total < best.total) best = t; });
    totals.forEach((t) => {
      steps.push({
        kind: 'route', phase: 'routes', route: t.id, routeNodes: t.nodes, total: t.total,
        narrationKey: 'trace.route.calc', params: { id: t.id, sum: t.sum, total: t.total },
        calc: [{ label: t.id, expr: t.sum, value: t.total }],
        highlight: { routeNodes: t.nodes, routeEdges: t.nodes.slice(0, -1).map((n, i) => [n, t.nodes[i + 1]]) },
      });
    });
    steps.push({
      kind: 'routePick', phase: 'routes', route: best.id, total: best.total,
      narrationKey: 'trace.route.pick', params: { id: best.id, total: best.total },
      calc: [{ label: 'min', expr: totals.map((t) => t.id + ' = ' + t.total).join('  ·  '), value: best.total }],
      highlight: { routeNodes: best.nodes, routeEdges: best.nodes.slice(0, -1).map((n, i) => [n, best.nodes[i + 1]]) },
    });
    return 1;
  }

  function frontierExerciseSteps(scn, steps) {
    if (!scn.frontierExercise || !scn.frontierExercise.length) return 0;
    const items = scn.frontierExercise.map((e) => Object.assign({}, e, { f: e.g + e.h }));
    items.forEach((e) => {
      steps.push({
        kind: 'frontierCalc', phase: 'frontier', node: e.node, g: e.g, h: e.h, f: e.f,
        narrationKey: 'trace.frontier.calc', params: { node: e.node, g: e.g, h: e.h, f: e.f },
        calc: [{ label: 'f(' + e.node + ')', expr: e.g + ' + ' + e.h, value: e.f }],
        highlight: { nodes: [e.node] },
        frontierExercise: items.map((x) => ({ node: x.node, g: x.g, h: x.h, f: x.f })),
      });
    });
    let best = items[0];
    items.forEach((e) => { if (e.f < best.f) best = e; });
    steps.push({
      kind: 'frontierPick', phase: 'frontier', node: best.node, f: best.f,
      narrationKey: 'trace.frontier.pick', params: { node: best.node, f: best.f },
      calc: [{ label: 'min f', expr: items.map((e) => 'f(' + e.node + ') = ' + e.f).join('  ·  '), value: best.f }],
      highlight: { nodes: [best.node] },
      frontierExercise: items.map((x) => ({ node: x.node, g: x.g, h: x.h, f: x.f })),
    });
    return 1;
  }

  /* ---------------------------------------------------------- BFS / DFS */
  function buildUninformed(scn, method) {
    const g = buildGraph(scn);
    const start = scn.start, goal = scn.goal;
    const steps = [];
    const frontier = [];       // BFS queue / DFS stack
    const visited = [];
    const values = {};
    const depthMap = {};
    const path = {};
    const discovered = new Set([start]);
    const entry = (id, depth, p) => ({ id, depth, path: p, g: depth, h: 0, f: depth });
    frontier.push(entry(start, 0, [start]));
    values[start] = { g: 0, h: 0, f: 0 };
    depthMap[start] = 0;
    path[start] = [start];
    steps.push({
      kind: 'init', phase: 'run',
      narrationKey: 'trace.init.' + method, params: { n: start },
      calc: [{ label: method === 'bfs' ? 'queue' : 'stack', expr: '[' + start + ']', value: 1 }],
      state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
    });
    let goalEntry = null;
    while (frontier.length) {
      const e = method === 'bfs' ? frontier.shift() : frontier.pop();
      visited.push(e.id);
      const label = method === 'bfs' ? 'trace.pop.bfs' : 'trace.pop.dfs';
      steps.push({
        kind: 'pop', node: e.id, g: e.depth, depth: e.depth,
        narrationKey: label, params: { n: e.id, d: e.depth, g: e.depth },
        calc: [{ label: method === 'bfs' ? 'dequeue' : 'pop', expr: e.id, value: e.depth }],
        state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path, current: e.id }, 'run'),
        highlight: { nodes: [e.id] },
      });
      if (e.id === goal) { goalEntry = e; break; }
      for (const nb of g.adj.get(e.id)) {
        if (discovered.has(nb.to)) {
          steps.push({
            kind: 'skip', node: nb.to,
            narrationKey: visited.includes(nb.to) ? 'trace.skip.closed' : 'trace.skip.frontier', params: { m: nb.to, old: depthMap[nb.to] },
            calc: [{ label: 'skip', expr: nb.to + ' already in frontier/visited', value: depthMap[nb.to] }],
            state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
            highlight: { edges: [[e.id, nb.to]] },
          });
          continue;
        }
        discovered.add(nb.to);
        const p = e.path.concat(nb.to);
        const child = entry(nb.to, e.depth + 1, p);
        frontier.push(child);
        values[nb.to] = { g: child.depth, h: 0, f: child.depth };
        depthMap[nb.to] = child.depth;
        path[nb.to] = p;
        steps.push({
          kind: 'discover', node: nb.to, g: child.depth, depth: child.depth,
          narrationKey: method === 'bfs' ? 'trace.discover.bfs' : 'trace.discover.dfs',
          params: { m: nb.to, n: e.id, d: child.depth, g: child.depth },
          calc: [{ label: 'depth(' + nb.to + ')', expr: 'depth(' + e.id + ') + 1', value: child.depth }],
          state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
          highlight: { edges: [[e.id, nb.to]], nodes: [nb.to] },
        });
      }
    }
    let answer = { found: false, path: [], cost: 0, expanded: visited.length, method };
    if (goalEntry) {
      answer = { found: true, path: goalEntry.path, cost: pathCost(g, goalEntry.path), edges: goalEntry.depth, expanded: visited.length, method };
      steps.push({
        kind: 'goal', node: goal, g: method === 'bfs' ? goalEntry.depth : answer.cost,
        narrationKey: method === 'bfs' ? 'trace.goal.bfs' : 'trace.goal.dfs',
        params: { n: goal, g: answer.cost },
        calc: [{ label: method === 'bfs' ? 'edges' : 'cost', expr: pathCost(g, goalEntry.path) + (method === 'bfs' ? ' edges' : ''), value: method === 'bfs' ? goalEntry.depth : answer.cost }],
        state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path, current: goal, goalPath: goalEntry.path }, 'run'),
        highlight: { nodes: goal, routeNodes: goalEntry.path },
      });
    } else {
      steps.push({ kind: 'done', narrationKey: 'trace.none', params: {}, calc: [], state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run') });
    }
    return { steps, answer };
  }

  /* ---------------------------------------------------------- UCS / A* */
  function buildInformed(scn, method, extraSteps) {
    const g = buildGraph(scn);
    const start = scn.start, goal = scn.goal;
    const steps = [];
    const frontier = [];
    const visited = [];
    const values = {};
    const bestG = {};
    const depthMap = {};
    const parent = {};
    const path = {};
    const pushE = (id, cost, parentId, p, depth) => {
      const e = { id, g: cost, h: hOf(scn, id), depth, path: p, parent: parentId };
      e.f = e.g + e.h;
      frontier.push(e);
      values[id] = { g: e.g, h: e.h, f: e.f };
      return e;
    };
    const startE = pushE(start, 0, null, [start], 0);
    bestG[start] = 0;
    depthMap[start] = 0;
    path[start] = [start];
    steps.push({
      kind: 'init', phase: 'run',
      narrationKey: 'trace.init.' + method,
      params: method === 'astar' ? { n: start, h: startE.h, f: startE.f } : { n: start },
      calc: method === 'astar'
        ? [{ label: 'f(' + start + ')', expr: '0 + ' + startE.h, value: startE.f }]
        : [{ label: 'queue', expr: '[' + start + '(g = 0)]', value: 1 }],
      state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
    });
    let goalEntry = null;
    while (frontier.length) {
      frontier.sort((a, b) => (method === 'astar' ? a.f - b.f : a.g - b.g) || a.id.localeCompare(b.id));
      const e = frontier.shift();
      const prio = (x) => (method === 'astar' ? x.f : x.g);
      const tieIds = frontier.filter((x) => prio(x) === prio(e)).map((x) => x.id);
      if (Math.abs(e.g - (bestG[e.id] == null ? POS : bestG[e.id])) > 1e-9) {
        steps.push({
          kind: 'stale', node: e.id, old: e.g,
          narrationKey: 'trace.stale', params: { n: e.id },
          calc: [{ label: 'stale', expr: 'frontier g(' + e.id + ') = ' + e.g + ' but best = ' + bestG[e.id], value: bestG[e.id] }],
          state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
          highlight: { nodes: [e.id] },
        });
        continue;
      }
      visited.push(e.id);
      const popKey = method === 'astar' ? 'trace.pop.astar' : 'trace.pop.ucs';
      steps.push({
        kind: 'pop', node: e.id, g: e.g, h: e.h, f: e.f, depth: e.depth, tieIds,
        narrationKey: popKey, params: method === 'astar' ? { n: e.id, g: e.g, h: e.h, f: e.f } : { n: e.id, g: e.g },
        calc: method === 'astar'
          ? [{ label: 'f(' + e.id + ')', expr: e.g + ' + ' + e.h, value: e.f }]
          : [{ label: 'g(' + e.id + ')', expr: String(e.g), value: e.g }],
        state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path, current: e.id }, 'run'),
        highlight: { nodes: [e.id] },
      });
      if (e.id === goal) { goalEntry = e; break; }
      for (const nb of g.adj.get(e.id)) {
        const ng = e.g + nb.cost;
        const old = bestG[nb.to];
        if (old != null && ng >= old - 1e-9) {
          steps.push({
            kind: 'skip', node: nb.to,
            narrationKey: visited.includes(nb.to) ? 'trace.skip.closed' : 'trace.skip.frontier', params: { m: nb.to, old: old },
            calc: [{ label: 'skip', expr: 'g(' + nb.to + ') = ' + ng + ' is not better than ' + old, value: old }],
            state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
            highlight: { edges: [[e.id, nb.to]] },
          });
          continue;
        }
        const isNew = old == null;
        if (!isNew) {
          const oldIdx = frontier.findIndex((x) => x.id === nb.to);
          if (oldIdx >= 0) frontier.splice(oldIdx, 1);
        }
        const p = e.path.concat(nb.to);
        const child = pushE(nb.to, ng, e.id, p, e.depth + 1);
        bestG[nb.to] = ng;
        parent[nb.to] = e.id;
        depthMap[nb.to] = e.depth + 1;
        path[nb.to] = p;
        const key = isNew ? 'trace.discover.' + method : 'trace.relax';
        steps.push({
          kind: isNew ? 'discover' : 'relax', node: nb.to, g: ng, h: child.h, f: child.f, old,
          narrationKey: key,
          params: method === 'astar'
            ? { m: nb.to, n: e.id, c: nb.cost, g: ng, h: child.h, f: child.f, old: old }
            : { m: nb.to, n: e.id, c: nb.cost, g: ng, old: old },
          calc: method === 'astar'
            ? [{ label: 'g(' + nb.to + ')', expr: 'g(' + e.id + ') + ' + nb.cost, value: ng },
              { label: 'f(' + nb.to + ')', expr: ng + ' + ' + child.h, value: child.f }]
            : [{ label: 'g(' + nb.to + ')', expr: 'g(' + e.id + ') + ' + nb.cost, value: ng }],
          state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run'),
          highlight: { edges: [[e.id, nb.to]], nodes: [nb.to] },
        });
      }
    }
    let answer = { found: false, path: [], cost: 0, expanded: visited.length, method };
    if (goalEntry) {
      answer = { found: true, path: goalEntry.path, cost: goalEntry.g, edges: goalEntry.path.length - 1, expanded: visited.length, method };
      steps.push({
        kind: 'goal', node: goal, g: goalEntry.g, h: 0, f: goalEntry.f,
        narrationKey: 'trace.goal', params: { n: goal, g: goalEntry.g },
        calc: [{ label: 'total cost', labelKey: 'visual.totalCost', expr: pathCost(g, goalEntry.path).toString(), value: goalEntry.g }],
        state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path, current: goal, goalPath: goalEntry.path }, 'run'),
        highlight: { nodes: goal, routeNodes: goalEntry.path },
      });
    } else {
      steps.push({ kind: 'done', narrationKey: 'trace.none', params: {}, calc: [], state: snapshotSearch({ method, scn, frontier, visited, values, depth: depthMap, path }, 'run') });
    }
    return { steps, answer };
  }

  /* ---------------------------------------------------------- trees */
  function buildTreeNodes(tree) {
    const nodes = {};
    let leafIndex = 0;
    function walk(n, id, depth) {
      const node = {
        id, depth, label: n.label || null, value: n.value,
        children: [], parent: null, leaf: n.value !== undefined, minimax: depth % 2 === 0 ? 'MAX' : 'MIN',
      };
      nodes[id] = node;
      if (!node.leaf) {
        n.children.forEach((c, i) => {
          const cid = id + '.' + i;
          node.children.push(cid);
          const child = walk(c, cid, depth + 1);
          child.parent = id;
        });
      } else {
        node.leafIndex = leafIndex++;
      }
      return node;
    }
    walk(tree, 'root', 0);
    return nodes;
  }

  function treeSnapshot(nodes, visited) {
    const state = { nodes: {}, values: {}, current: null, pruned: [], alpha: null, beta: null };
    Object.values(nodes).forEach((n) => {
      state.nodes[n.id] = { id: n.id, depth: n.depth, label: n.label, value: n.value, leaf: n.leaf, minimax: n.minimax, children: n.children, parent: n.parent };
      if (n.value !== undefined) state.values[n.id] = n.value;
    });
    state.pruned = nodes.__pruned || [];
    return state;
  }

  function treeSteps(scn) {
    const nodes = buildTreeNodes(scn.tree);
    const steps = [];
    const pruned = new Set();
    Object.defineProperty(nodes, '__pruned', { value: pruned, enumerable: false });
    const snap = (current) => {
      const s = treeSnapshot(nodes, pruned);
      s.current = current || null;
      return s;
    };
    let rootValue = null;
    const infos = {};
    function leafStep(node) {
      steps.push({
        kind: 'treeLeaf', node: node.id, value: node.value,
        narrationKey: 'trace.tree.leaf', params: { label: node.label ? node.label : node.id, v: node.value },
        calc: [{ label: 'utility', expr: node.label ? node.label : node.id, value: node.value }],
        state: snap(node.id),
        highlight: { treeNode: node.id },
      });
    }
    function backupStep(node, value) {
      const vals = node.children.map((cid) => infos[cid]).filter(Boolean).map((x) => x.value);
      steps.push({
        kind: 'treeBackup', node: node.id, value, minimax: node.minimax,
        narrationKey: 'trace.tree.backup.' + node.minimax.toLowerCase(),
        params: { label: node.label ? node.label : node.id, vals: vals.join(', '), v: value },
        calc: [{ label: node.minimax, expr: vals.join(' , '), value }],
        state: snap(node.id),
        highlight: { treeNode: node.id },
      });
    }
    // plain minimax (also used as the reference values for alpha-beta)
    function minimax(node, alpha, beta, useAlphaBeta) {
      if (node.leaf) { infos[node.id] = { value: node.value }; leafStep(node); return node.value; }
      let value = node.minimax === 'MAX' ? NEG : POS;
      let alphaCur = alpha, betaCur = beta;
      for (let ci = 0; ci < node.children.length; ci++) {
        const cid = node.children[ci];
        const v = minimax(nodes[cid], alphaCur, betaCur, useAlphaBeta);
        value = node.minimax === 'MAX' ? Math.max(value, v) : Math.min(value, v);
        if (useAlphaBeta) {
          if (node.minimax === 'MAX') {
            alphaCur = Math.max(alphaCur, value);
            steps.push({
              kind: 'treeAlpha', node: node.id, alpha: alphaCur, beta: betaCur,
              narrationKey: 'trace.tree.alpha', params: { label: node.label ? node.label : node.id, v: value, a: alphaCur },
              calc: [{ label: 'alpha', expr: 'max(alpha, ' + value + ')', value: alphaCur }],
              state: Object.assign(snap(node.id), { alpha: alphaCur, beta: betaCur }),
              highlight: { treeNode: node.id },
            });
          } else {
            betaCur = Math.min(betaCur, value);
            steps.push({
              kind: 'treeBeta', node: node.id, alpha: alphaCur, beta: betaCur,
              narrationKey: 'trace.tree.beta', params: { label: node.label ? node.label : node.id, v: value, b: betaCur },
              calc: [{ label: 'beta', expr: 'min(beta, ' + value + ')', value: betaCur }],
              state: Object.assign(snap(node.id), { alpha: alphaCur, beta: betaCur }),
              highlight: { treeNode: node.id },
            });
          }
          if (betaCur <= alphaCur) {
            const rest = node.children.slice(ci + 1);
            rest.forEach((rid) => markPruned(nodes[rid], pruned));
            steps.push({
              kind: 'treePrune', node: node.id,
              narrationKey: 'trace.tree.prune', params: { label: node.label ? node.label : node.id, a: alphaCur, b: betaCur },
              calc: [{ label: 'prune', expr: 'beta ' + betaCur + ' <= alpha ' + alphaCur, value: rest.length }],
              state: Object.assign(snap(node.id), { alpha: alphaCur, beta: betaCur, pruned: Array.from(pruned) }),
              highlight: { treeNode: node.id, pruned: rest },
            });
            break;
          }
        }
      }
      infos[node.id] = { value };
      node.value = value;
      backupStep(node, value);
      return value;
    }
    function markPruned(node, set) {
      set.add(node.id);
      (node.children || []).forEach((cid) => markPruned(nodes[cid], set));
    }
    if (scn.method === 'alphabeta') {
      rootValue = minimax(nodes.root, NEG, POS, true);
    } else {
      rootValue = minimax(nodes.root, NEG, POS, false);
    }
    const root = nodes.root;
    let choice = null;
    if (root.children.length) {
      let bestId = root.children[0];
      root.children.forEach((cid) => { if (infos[cid].value > infos[bestId].value) bestId = cid; });
      choice = nodes[bestId].label || bestId;
    }
    steps.push({
      kind: 'treeDone', value: rootValue, choice: choice || '', choiceI18n: choice || null,
      narrationKey: 'trace.tree.done', params: { v: rootValue },
      calc: [{ label: 'root', expr: 'MAX', value: rootValue }],
      state: Object.assign(snap('root'), { alpha: null, beta: null }),
    });
    return { steps, answer: { value: rootValue, choice, pruned: pruned.size, leaves: Object.values(nodes).filter((n) => n.leaf).length } };
  }

  /* ---------------------------------------------------------- probability (Bayes + expected utility) */
  const round = (x, d = 4) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));

  function buildProb(scn) {
    const steps = [];
    const p = scn.prior;
    const q = round(1 - p);
    const j1 = round(scn.likelihoodGivenHyp * p);
    const j2 = round(scn.likelihoodGivenNotHyp * q);
    const ev = round(j1 + j2);
    const post = round(j1 / ev);
    const npost = round(j2 / ev);
    const postRaw = j1 / ev;
    const npostRaw = j2 / ev;
    const ratio = (num, den) => {
      const k = 10000;
      let a = Math.round(num * k), b = Math.round(den * k);
      const gcd = (x, y) => (y ? gcd(y, x % y) : x);
      const g = gcd(a, b) || 1;
      a /= g; b /= g;
      return b === 1 ? String(a) : a + '/' + b;
    };
    const postExpr = Math.abs(postRaw - post) < 1e-12 ? String(post) : ratio(j1, ev);
    const npostExpr = Math.abs(npostRaw - npost) < 1e-12 ? String(npost) : ratio(j2, ev);
    const H = scn.hypothesis, E = scn.evidence;
    const push = (o) => steps.push(o);
    push({
      kind: 'probPrior', phase: 'run',
      narrationKey: 'trace.prob.prior', params: { h: H, p: p, q: q },
      calc: [{ labelKey: 'calc.pH', labelParams: { h: H }, expr: String(p), value: p },
        { labelKey: 'calc.pNotH', labelParams: { h: H }, expr: '1 - ' + p, value: q }],
      state: { prior: p, posterior: null, j1: null, j2: null, evidence: null, eus: {}, best: null },
    });
    push({
      kind: 'probLikelihood', phase: 'run',
      narrationKey: 'trace.prob.likelihood', params: { e: E, h: H, l1: scn.likelihoodGivenHyp, l2: scn.likelihoodGivenNotHyp },
      calc: [{ labelKey: 'calc.pEgivenH', labelParams: { e: E, h: H }, expr: String(scn.likelihoodGivenHyp), value: scn.likelihoodGivenHyp },
        { labelKey: 'calc.pEgivenNotH', labelParams: { e: E, h: H }, expr: String(scn.likelihoodGivenNotHyp), value: scn.likelihoodGivenNotHyp }],
      state: { prior: p, posterior: null, j1: null, j2: null, evidence: null, eus: {}, best: null },
    });
    push({
      kind: 'probJoint', phase: 'run',
      narrationKey: 'trace.prob.joint', params: { e: E, h: H, l1: scn.likelihoodGivenHyp, l2: scn.likelihoodGivenNotHyp, p: p, q: q, j1: j1, j2: j2 },
      calc: [{ labelKey: 'calc.jointH', labelParams: { e: E, h: H }, expr: scn.likelihoodGivenHyp + ' × ' + p, value: j1 },
        { labelKey: 'calc.jointNotH', labelParams: { e: E, h: H }, expr: scn.likelihoodGivenNotHyp + ' × ' + q, value: j2 }],
      state: { prior: p, posterior: null, j1: j1, j2: j2, evidence: null, eus: {}, best: null },
    });
    push({
      kind: 'probEvidence', phase: 'run',
      narrationKey: 'trace.prob.evidence', params: { e: E, j1: j1, j2: j2, ev: ev },
      calc: [{ labelKey: 'calc.pE', labelParams: { e: E }, expr: j1 + ' + ' + j2, value: ev }],
      state: { prior: p, posterior: null, j1: j1, j2: j2, evidence: ev, eus: {}, best: null },
    });
    push({
      kind: 'probPosterior', phase: 'run',
      narrationKey: 'trace.prob.posterior', params: { e: E, h: H, j1: j1, ev: ev, post: post, npost: npost },
      calc: [{ labelKey: 'calc.posterior', labelParams: { e: E, h: H }, expr: j1 + ' / ' + ev, value: post },
        { labelKey: 'calc.posteriorNot', labelParams: { e: E, h: H }, expr: j2 + ' / ' + ev, value: npost }],
      state: { prior: p, posterior: post, j1: j1, j2: j2, evidence: ev, eus: {}, best: null },
    });
    const eus = {};
    scn.actions.forEach((a) => {
      const eu = round(postRaw * a.utilityIfHyp + npostRaw * a.utilityIfNotHyp);
      eus[a.id] = eu;
      push({
        kind: 'probEU', phase: 'run', action: a.id,
        narrationKey: 'trace.prob.eu', params: { action: a.label, post: post, npost: npost, uh: a.utilityIfHyp, un: a.utilityIfNotHyp, eu: eu },
        calc: [{ labelKey: 'calc.eu', labelParams: { action: a.label }, expr: postExpr + ' × ' + a.utilityIfHyp + ' + ' + npostExpr + ' × ' + a.utilityIfNotHyp, value: eu }],
        state: { prior: p, posterior: post, j1: j1, j2: j2, evidence: ev, eus: Object.assign({}, eus), best: null },
      });
    });
    let best = scn.actions[0].id;
    scn.actions.forEach((a) => { if (eus[a.id] > eus[best]) best = a.id; });
    const bestAction = scn.actions.find((x) => x.id === best);
    push({
      kind: 'probChoice', phase: 'run', action: best,
      narrationKey: 'trace.prob.choice', params: { action: bestAction.label, eu: eus[best] },
      calc: scn.actions.map((a) => ({ labelKey: 'calc.eu', labelParams: { action: a.label }, expr: postExpr + ' × ' + a.utilityIfHyp + ' + ' + npostExpr + ' × ' + a.utilityIfNotHyp, value: eus[a.id] })),
      state: { prior: p, posterior: post, j1: j1, j2: j2, evidence: ev, eus: Object.assign({}, eus), best: best },
    });
    push({
      kind: 'probDone', phase: 'run',
      narrationKey: 'trace.prob.done', params: {},
      calc: [],
      state: { prior: p, posterior: post, j1: j1, j2: j2, evidence: ev, eus: Object.assign({}, eus), best: best },
    });
    return {
      steps,
      answer: { posterior: post, npost: npost, evidence: ev, eus: eus, best: best, bestLabel: bestAction.label },
    };
  }

  /* ---------------------------------------------------------- logistic regression: one gradient step */
  function buildLogistic(scn) {
    const d = scn.params;
    const z = round(d.w * d.x + d.b);
    const p0 = d.pApprox != null ? d.pApprox : round(sigmoid(z), 4);
    const dz = round(p0 - d.y);
    const dw = round(dz * d.x);
    const db = dz;
    const wn = round(d.w - d.eta * dw);
    const bn = round(d.b - d.eta * db);
    const nz = round(wn * d.x + bn);
    const np = round(sigmoid(nz), 4);
    const dir = d.y === 0 ? 'down' : 'up';
    const steps = [];
    const push = (o) => steps.push(o);
    const base = { w: d.w, b: d.b, z: null, p: null, dz: null, dw: null, db: null, wn: null, bn: null, nz: null, np: null, dir: null };
    push({
      kind: 'logInit', phase: 'run',
      narrationKey: 'trace.log.init', params: { w: d.w, b: d.b, x: d.x, y: d.y, eta: d.eta },
      calc: [{ labelKey: 'calc.w', expr: String(d.w), value: d.w }, { labelKey: 'calc.b', expr: String(d.b), value: d.b }],
      state: Object.assign({}, base),
    });
    push({
      kind: 'logZ', phase: 'run',
      narrationKey: 'trace.log.z', params: { w: d.w, b: d.b, x: d.x, z: z },
      calc: [{ labelKey: 'calc.z', expr: d.w + ' × ' + d.x + ' + ' + d.b, value: z }],
      state: Object.assign({}, base, { z: z }),
    });
    push({
      kind: 'logP', phase: 'run',
      narrationKey: 'trace.log.p', params: { z: z, p: p0 },
      calc: [{ labelKey: 'calc.p', expr: 'σ(' + z + ')', value: p0 }],
      state: Object.assign({}, base, { z: z, p: p0 }),
    });
    push({
      kind: 'logDz', phase: 'run',
      narrationKey: 'trace.log.dz', params: { p: p0, y: d.y, dz: dz },
      calc: [{ labelKey: 'calc.dz', expr: p0 + ' − ' + d.y, value: dz }],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz }),
    });
    push({
      kind: 'logGrad', phase: 'run',
      narrationKey: 'trace.log.grad', params: { dz: dz, x: d.x, dw: dw, db: db },
      calc: [{ labelKey: 'calc.dw', expr: dz + ' × ' + d.x, value: dw }, { labelKey: 'calc.db', expr: String(db), value: db }],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz, dw: dw, db: db }),
    });
    push({
      kind: 'logW', phase: 'run',
      narrationKey: 'trace.log.w', params: { w: d.w, eta: d.eta, dw: dw, wn: wn },
      calc: [{ labelKey: 'calc.wNew', expr: d.w + ' − ' + d.eta + ' × ' + dw, value: wn }],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz, dw: dw, db: db, wn: wn }),
    });
    push({
      kind: 'logB', phase: 'run',
      narrationKey: 'trace.log.b', params: { b: d.b, eta: d.eta, db: db, bn: bn },
      calc: [{ labelKey: 'calc.bNew', expr: d.b + ' − ' + d.eta + ' × ' + db, value: bn }],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz, dw: dw, db: db, wn: wn, bn: bn }),
    });
    push({
      kind: 'logNew', phase: 'run',
      narrationKey: 'trace.log.new', params: { wn: wn, x: d.x, bn: bn, nz: nz, np: np },
      calc: [{ labelKey: 'calc.newZ', expr: wn + ' × ' + d.x + ' + ' + bn, value: nz }, { labelKey: 'calc.newP', expr: 'σ(' + nz + ')', value: np }],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz, dw: dw, db: db, wn: wn, bn: bn, nz: nz, np: np }),
    });
    push({
      kind: 'logDone', phase: 'run',
      narrationKey: dir === 'down' ? 'trace.log.done.down' : 'trace.log.done.up', params: { wn: wn, bn: bn },
      calc: [],
      state: Object.assign({}, base, { z: z, p: p0, dz: dz, dw: dw, db: db, wn: wn, bn: bn, nz: nz, np: np, dir: dir }),
    });
    return { steps, answer: { w: wn, b: bn, newP: np, direction: dir, oldP: p0 } };
  }

  /* ---------------------------------------------------------- Q-learning: one TD update */
  function buildQlearn(scn) {
    const d = scn.params;
    const target = round(d.r + d.gamma * d.nextBest);
    const err = round(target - d.Q);
    const qn = round(d.Q + d.alpha * err);
    const dir = err >= 0 ? 'up' : 'down';
    const steps = [];
    const push = (o) => steps.push(o);
    push({
      kind: 'qInit', phase: 'run',
      narrationKey: 'trace.q.init', params: { Q: d.Q, r: d.r, g: d.gamma, nb: d.nextBest, a: d.alpha },
      calc: [{ labelKey: 'calc.Q', expr: String(d.Q), value: d.Q }],
      state: { Q: d.Q, target: null, err: null, qn: null, dir: null },
    });
    push({
      kind: 'qTarget', phase: 'run',
      narrationKey: 'trace.q.target', params: { r: d.r, g: d.gamma, nb: d.nextBest, target: target },
      calc: [{ labelKey: 'calc.target', expr: d.r + ' + ' + d.gamma + ' × ' + d.nextBest, value: target }],
      state: { Q: d.Q, target: target, err: null, qn: null, dir: null },
    });
    push({
      kind: 'qError', phase: 'run',
      narrationKey: 'trace.q.error', params: { target: target, Q: d.Q, err: err },
      calc: [{ labelKey: 'calc.tdError', expr: target + ' − ' + d.Q, value: err }],
      state: { Q: d.Q, target: target, err: err, qn: null, dir: null },
    });
    push({
      kind: 'qUpdate', phase: 'run',
      narrationKey: 'trace.q.update', params: { Q: d.Q, a: d.alpha, err: err, qn: qn },
      calc: [{ labelKey: 'calc.Qnew', expr: d.Q + ' + ' + d.alpha + ' × ' + err, value: qn }],
      state: { Q: d.Q, target: target, err: err, qn: qn, dir: dir },
    });
    push({
      kind: 'qDone', phase: 'run',
      narrationKey: dir === 'up' ? 'trace.q.done.up' : 'trace.q.done.down', params: { qn: qn },
      calc: [],
      state: { Q: d.Q, target: target, err: err, qn: qn, dir: dir },
    });
    return { steps, answer: { target: target, Q: qn, direction: dir, error: err } };
  }

  /* ---------------------------------------------------------- Python code tracing (authored steps) */
  function buildCode(scn) {
    const steps = (scn.steps || []).map((s, i) => {
      const step = Object.assign({}, s);
      step.i = i;
      step.kind = 'codeStep';
      step.phase = 'run';
      return step;
    });
    return { steps, answer: scn.answer || { output: [] } };
  }

  /* ---------------------------------------------------------- rules: forward chaining */
  function buildRules(scn) {
    const steps = [];
    const known = new Set((scn.facts || []).filter((f) => f.initial).map((f) => f.id));
    const fired = new Set();
    const actions = [];
    const factsOf = (ids) => ids.map((id) => (scn.facts.find((f) => f.id === id) || {}).label || id);
    const fire = (rule) => {
      fired.add(rule.id);
      (rule.add || []).forEach((fid) => known.add(fid));
      if (rule.action) actions.push(rule.action);
    };
    steps.push({
      kind: 'rulesInit', phase: 'run',
      narrationKey: 'trace.rules.init', params: { facts: factsOf(Array.from(known)) },
      calc: [{ labelKey: 'calc.factsKnown', expr: Array.from(known).join(', '), value: known.size }],
      state: { known: Array.from(known), fired: [], actions: [] },
    });
    let changed = true;
    let pass = 0;
    while (changed && pass < 10) {
      changed = false;
      pass++;
      for (const rule of scn.rules) {
        if (fired.has(rule.id)) continue;
        const missing = (rule.if || []).filter((fid) => !known.has(fid));
        steps.push({
          kind: 'ruleCheck', phase: 'run', rule: rule.id,
          narrationKey: missing.length ? 'trace.rules.check.missing' : 'trace.rules.check.ok',
          params: { rule: rule.label, missing: factsOf(missing) },
          calc: [{ labelKey: 'calc.ruleConditions', expr: rule.if.join(' AND '), value: rule.if.length - missing.length }],
          state: { known: Array.from(known), fired: Array.from(fired), actions: actions.slice(), checked: rule.id },
        });
        if (!missing.length) {
          fire(rule);
          changed = true;
          steps.push({
            kind: 'ruleFire', phase: 'run', rule: rule.id,
            narrationKey: 'trace.rules.fire', params: { rule: rule.label, added: factsOf(rule.add || []), action: rule.action },
            calc: [{ labelKey: 'calc.fired', expr: rule.id, value: (rule.add || []).length }],
            state: { known: Array.from(known), fired: Array.from(fired), actions: actions.slice() },
          });
        }
      }
    }
    steps.push({
      kind: 'rulesDone', phase: 'run',
      narrationKey: 'trace.rules.done', params: { actions: actions, known: factsOf(Array.from(known)) },
      calc: [{ labelKey: 'calc.actionsInferred', expr: String(actions.length), value: actions.length }],
      state: { known: Array.from(known), fired: Array.from(fired), actions: actions.slice() },
    });
    return {
      steps,
      answer: { fired: Array.from(fired), actions: actions.slice(), known: Array.from(known) },
    };
  }

  /* ---------------------------------------------------------- planning: preconditions and effects */
  function buildPlanning(scn) {
    const facts = new Set((scn.facts || []).filter((f) => f.initial).map((f) => f.id));
    const factsOf = (ids) => ids.map((id) => (scn.facts.find((f) => f.id === id) || {}).label || id);
    const findAction = (id) => (scn.actions || []).find((a) => a.id === id) || { id, label: id, pre: [], add: [], del: [] };
    const steps = [];
    const plan = (scn.plan || []).slice();
    steps.push({
      kind: 'planInit', phase: 'run',
      narrationKey: 'trace.plan.init', params: { facts: factsOf(Array.from(facts)) },
      calc: [{ labelKey: 'calc.factsKnown', expr: Array.from(facts).join(', '), value: facts.size }],
      state: { facts: Array.from(facts), action: null, plan, done: [] },
    });
    const done = [];
    let failed = false;
    for (const aid of plan) {
      const action = findAction(aid);
      const missing = (action.pre || []).filter((fid) => !facts.has(fid));
      steps.push({
        kind: 'planCheck', phase: 'run', action: aid,
        narrationKey: missing.length ? 'trace.plan.fail' : 'trace.plan.check.ok',
        params: { action: action.label, missing: factsOf(missing) },
        calc: [{ labelKey: 'calc.preconditions', expr: (action.pre || []).join(' AND '), value: (action.pre || []).length - missing.length }],
        state: { facts: Array.from(facts), action: aid, plan, done: done.slice(), missing: missing.slice() },
      });
      if (missing.length) { failed = true; break; }
      const addedIds = action.add || [], removedIds = action.del || [];
      removedIds.forEach((fid) => facts.delete(fid));
      addedIds.forEach((fid) => facts.add(fid));
      done.push(aid);
      const actKey = addedIds.length && removedIds.length ? 'trace.plan.act' : addedIds.length ? 'trace.plan.act.addonly' : removedIds.length ? 'trace.plan.act.delonly' : 'trace.plan.act.none';
      steps.push({
        kind: 'planAct', phase: 'run', action: aid,
        narrationKey: actKey, params: { action: action.label, added: factsOf(addedIds), removed: factsOf(removedIds) },
        calc: [{ labelKey: 'calc.effects', expr: (action.add || []).join(', ') || '—', value: (action.add || []).length }],
        state: { facts: Array.from(facts), action: aid, plan, done: done.slice() },
      });
    }
    const lastAction = findAction(plan[plan.length - 1]) || {};
    const goal = (scn.goal && scn.goal.length) ? scn.goal : (lastAction.add || []);
    const goalMet = goal.length ? goal.every((g) => facts.has(g)) : true;
    steps.push({
      kind: 'planDone', phase: 'run',
      narrationKey: goalMet ? 'trace.plan.done' : 'trace.plan.notDone',
      params: { goal: factsOf(goal), actions: done.map((id) => findAction(id).label) },
      calc: [{ labelKey: 'calc.goalReached', expr: String(goalMet), value: goalMet ? 1 : 0 }],
      state: { facts: Array.from(facts), action: null, plan, done: done.slice(), goalMet },
    });
    return {
      steps,
      answer: { plan: done.map((id) => findAction(id).label), goalMet, failed, facts: Array.from(facts) },
    };
  }

  /* ---------------------------------------------------------- public API */
  Traces.build = function (scn) {
    if (!scn || !scn.kind) throw new Error('trace scenario needs kind');
    if (scn.kind === 'search') {
      const part = [];
      routeSteps(scn, scn.method, part);
      frontierExerciseSteps(scn, part);
      const run = scn.method === 'bfs' || scn.method === 'dfs'
        ? buildUninformed(scn, scn.method)
        : buildInformed(scn, scn.method, part);
      const steps = part.concat(run.steps);
      steps.forEach((s, i) => { s.i = i; });
      return { steps, answer: run.answer, partCount: part.length ? 1 : 0 };
    }
    if (scn.kind === 'rules') { const res = buildRules(scn); res.steps.forEach((x, i) => { x.i = i; }); return res; }
    if (scn.kind === 'planning') { const res = buildPlanning(scn); res.steps.forEach((x, i) => { x.i = i; }); return res; }
    if (scn.kind === 'prob') { const res = buildProb(scn); res.steps.forEach((x, i) => { x.i = i; }); return res; }
    if (scn.kind === 'logistic') { const res = buildLogistic(scn); res.steps.forEach((x, i) => { x.i = i; }); return res; }
    if (scn.kind === 'qlearn') { const res = buildQlearn(scn); res.steps.forEach((x, i) => { x.i = i; }); return res; }
    if (scn.kind === 'code') { return buildCode(scn); }
    if (scn.kind === 'tree') {
      const res = treeSteps(scn);
      res.steps.forEach((s, i) => { s.i = i; });
      return res;
    }
    throw new Error('unknown trace kind: ' + scn.kind);
  };

  /** Run the same graph problem with a different method (for comparison panels). */
  Traces.analyze = function (scn, method) {
    const clone = JSON.parse(JSON.stringify(scn));
    clone.method = method;
    if (method !== 'astar') delete clone.frontierExercise;
    const res = Traces.build(clone);
    return { method, steps: res.steps.length, answer: res.answer };
  };

  /** Edge cost map for a scenario (used by the player). */
  Traces.edgeCost = function (scn, a, b) {
    const g = buildGraph(scn);
    return g.edgeCost(a, b);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Traces;
  root.Traces = Traces;
})(typeof window !== 'undefined' ? window : globalThis);
