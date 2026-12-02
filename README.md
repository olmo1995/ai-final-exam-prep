# AI Final Exam — Study Hub

A static, mobile-first study website for the first-year **Fundamentals of Artificial Intelligence** final exam
(120 minutes · 100 marks · closed book · campus delivery robot case study).

**Live site:** https://olmo1995.github.io/ai-final-exam-prep/

## What is inside

- **12 study modules** covering every topic used by the two preparation papers: AI foundations, BFS/DFS, UCS,
  A*, minimax and alpha-beta, rules and planning, Bayes' rule, expected utility, supervised learning,
  logistic regression and gradient descent, Q-learning, and Python code tracing + exam strategy.
- **Visual guides** — the new step-by-step layer (`#/visual`). Each algorithm runs as a deterministic trace:
  the stage shows the frontier/visited nodes or the game tree, the panel shows the arithmetic
  (g, h, f, α, β, route totals, backups), the narration explains the current decision, and the exam-answer
  panel fills in as the run reaches its result. BFS, DFS, UCS, A*, minimax and alpha-beta are covered;
  every guide links back to the exact exercises of Papers B/C and to the concept cards.
- **Concept map** — bilingual (EN/ES) cards and a 12-row comparison table explaining what each method is
  for, what guarantee it gives, when it fails, and why one method beats another.
- **A practice question bank** (MCQs, true/false, multi-step calculations, Python output, ordering, and
  written answers with rubrics). Every objective answer is checked against the official answer key.
- **Two full mock exams** — Paper B and Paper C, each 120 minutes / 100 marks, with the published marking
  scheme. The paper is auto-marked; written answers use the official rubric as a self-assessment.
- **A printable one-page cheat sheet** with all formulas, decision rules and traps.
- **Progress tracking** in the browser (answers, accuracy by module, mistakes to replay, exam attempts).
  Nothing is uploaded — it is all `localStorage` on your device.
- **English / Spanish**: the EN/ES button in the header switches the interface, the full study notes
  (all sections, definitions and formulas), the cheat sheet, the visual guides, the trace narration and
  the module metadata. Exam questions stay in English because that is the exam language (a banner explains
  this in Spanish mode).


## How to study

1. **Learn** — read a module, re-do every worked example on paper, tick the self-check list.
2. **Drill** — answer the module questions; read the explanation even when correct.
3. **Replay** — use *Mistake replay* until every module is above 80% accuracy.
4. **Simulate** — sit Paper B and Paper C timed and closed-book, then review every wrong answer.

## Tech

No build step for the app itself, no framework, no external requests: plain HTML/CSS/JavaScript served by
GitHub Pages. The service worker is generated (`node tools/build-sw.mjs`) whenever content changes.
Installable as a PWA (manifest + generated service worker) with a full offline cache, keyboard-accessible
navigation, skip link, focus management, ARIA tabs/dialogs and reduced-motion support.

```
index.html              app shell
assets/styles.css       responsive light/dark theme
assets/app.js           data loading, store, router, study views
assets/quiz.js          practice + timed exam engine and grading
data/course.json        course map
data/modules/m01..m12   study notes
data/questions/*        question bank (per module + Paper B + Paper C)
data/exams/*            mock exam definitions
data/cheatsheet.json    formula sheet + exam plan
data/traces/            visual trace scenarios + index (deterministic runs)
data/visual-concepts.json bilingual concept cards + method comparison
data/i18n/              Spanish translations of module metadata
assets/i18n.js          EN/ES dictionary + language runtime
assets/traces.js        deterministic trace generators (testable in Node)
assets/visual.js        visual index, concept map and step-by-step trace player
tools/validate.mjs      data schema/integrity validator
tools/validate-visual.mjs  visual layer validator
tools/test-traces.mjs   generator tests against the official answer keys
tools/build-sw.mjs      service-worker generator (precaches every shipped file)
manifest.webmanifest    PWA manifest + assets/icons/ (192/512 + maskable + Apple touch)
sw.js                   generated offline cache (do not edit by hand)
assets/icons/           app icons
```

## Offline & install

- Progressive web app: `manifest.webmanifest` + the generated `sw.js` precache the whole site (76 files),
  so it keeps working without internet after the first visit.
- Install it from the browser menu (“Add to Home Screen”) on a phone for a full-screen app window.
- After changing content run `node tools/build-sw.mjs` to bump the cache version, then redeploy.

## Run locally

```bash
# any static server works
python -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly from disk will not work (browsers block `fetch` for local files).

## Validate the data

```bash
node tools/validate.mjs          # warnings for missing files during development
node tools/validate.mjs --strict # full check
```

## Disclaimer

Built from the two official preparation papers (Paper B and Paper C) and their published answer keys.
It is a study aid: if anything looks unclear, check it with your instructor.

© 2026 olmo1995. Code under the MIT License (see `LICENSE`); study content is based on the course's
published preparation papers and is not affiliated with the instructor.
