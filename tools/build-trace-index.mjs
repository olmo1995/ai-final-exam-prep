#!/usr/bin/env node
/**
 * Rebuild data/traces/index.json from the trace files.
 * Keeps the listing metadata (titles/subtitles/papers/questionIds/alsoModules) in sync with the
 * scenario files so the site never shows stale entries. Run after adding or editing traces.
 *
 *   node tools/build-trace-index.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'data/traces');
const KIND_ORDER = { search: 0, tree: 1, prob: 2, logistic: 3, qlearn: 4, code: 5, rules: 6, planning: 7 };
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'index.json').sort();
const traces = [];
for (const file of files) {
  const rel = `data/traces/${file}`;
  let scn;
  try { scn = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) { console.error(`skip ${file}: ${e.message}`); continue; }
  if (!scn.id || !scn.kind || !scn.module || !scn.title || !scn.subtitle) { console.error(`skip ${file}: missing id/kind/module/title/subtitle`); continue; }
  const entry = {
    id: scn.id,
    file: rel,
    module: scn.module,
    kind: scn.kind,
    method: scn.method || scn.kind,
    papers: scn.papers || [],
    questionIds: scn.questionIds || [],
    title: scn.title,
    subtitle: scn.subtitle,
  };
  if (scn.alsoModules && scn.alsoModules.length) entry.alsoModules = scn.alsoModules;
  traces.push(entry);
}
traces.sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || a.id.localeCompare(b.id));
const out = { version: 1, traces };
fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`wrote data/traces/index.json with ${traces.length} traces`);
