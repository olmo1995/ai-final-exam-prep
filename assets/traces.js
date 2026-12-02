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
      answer = { found: true, path: goalEntry.path, cost: goalEntry.g, expanded: visited.length, method };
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
