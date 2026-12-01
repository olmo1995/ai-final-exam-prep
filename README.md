# AI Final Exam — Study Hub

A static, mobile-first study website for the first-year **Fundamentals of Artificial Intelligence** final exam
(120 minutes · 100 marks · closed book · campus delivery robot case study).

**Live site:** https://olmo1995.github.io/ai-final-exam-prep/

## What is inside

- **12 study modules** covering every topic used by the two preparation papers: AI foundations, BFS/DFS, UCS,
  A*, minimax and alpha-beta, rules and planning, Bayes' rule, expected utility, supervised learning,
  logistic regression and gradient descent, Q-learning, and Python code tracing + exam strategy.
- **A practice question bank** (MCQs, true/false, multi-step calculations, Python output, ordering, and
  written answers with rubrics). Every objective answer is checked against the official answer key.
- **Two full mock exams** — Paper B and Paper C, each 120 minutes / 100 marks, with the published marking
  scheme. The paper is auto-marked; written answers use the official rubric as a self-assessment.
- **A printable one-page cheat sheet** with all formulas, decision rules and traps.
- **Progress tracking** in the browser (answers, accuracy by module, mistakes to replay, exam attempts).
  Nothing is uploaded — it is all `localStorage` on your device.

## How to study

1. **Learn** — read a module, re-do every worked example on paper, tick the self-check list.
2. **Drill** — answer the module questions; read the explanation even when correct.
3. **Replay** — use *Mistake replay* until every module is above 80% accuracy.
4. **Simulate** — sit Paper B and Paper C timed and closed-book, then review every wrong answer.

## Tech

No build step, no framework, no external requests: plain HTML/CSS/JavaScript served by GitHub Pages.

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
tools/validate.mjs      data schema/integrity validator
```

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
