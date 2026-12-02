# SPEC — Phase 4 (full Spanish study notes)

Internal/local spec (gitignored). Bilingual site: English remains the exam language; Spanish mode must show
the whole study layer in Spanish without losing any number, formula, paper reference or code identifier.

## A. Study-notes translation — `data/i18n/notes-m01-m06.es.json` and `notes-m07-m12.es.json`

```json
{
  "version": 1,
  "modules": {
    "m01": {
      "sections": [
        {
          "blocks": [
            {"type": "p", "text": "…"},
            {"type": "list", "items": ["…", "…"]},
            {"type": "table", "head": ["…"], "rows": [["…"]]},
            {"type": "formula", "text": "…", "note": "…"},
            {"type": "callout", "title": "…", "text": "…"},
            {"type": "steps", "title": "…", "items": ["…"]},
            {"type": "keyval", "items": [{"k": "…", "v": "…"}]},
            {"type": "example", "title": "…", "body": "…"},
            {"type": "code", "caption": "…"}
          ]
        }
      ],
      "definitions": [{"term": "…", "definition": "…"}],
      "formulas": [{"name": "…", "when": "…"}]
    }
  }
}
```

Rules:
- One section entry per original `sections[i]` (same order); inside, one block entry per original block
  (same order and same `type`).
- Translate the user-visible text fields only; keep JSON shape identical:
  - `p.text`; `list.items` (same count); `table.head` + every `rows[ri][ci]` (same shape);
    `formula.text` + optional `note`; `callout.title` + `text`; `steps.title` + `items` (same count);
    `keyval.items[i].k` and `.v` (same count); `example.title` + `body`; `code.caption` if the English
    block has one (the `code` itself is not translated).
- Keep unchanged: all numbers, formulas, math symbols (× ÷ − ≈ ≤ → γ α η β σ), node ids (S, A, G…),
  paper references (Paper B §III.1), code identifiers (battery_low, next_best, print) and algorithm names.
- Natural Spanish for a first-year student; first use of an English exam term in parentheses
  ("la frontera (frontier)", "el coste acumulado (g)", "la utilidad esperada (expected utility)",
  "la verosimilitud (likelihood)", "el error TD (TD error)", "la poda alfa-beta").
- Do not merge, split, drop or reorder anything. No HTML, no LaTeX, no extra fields.
- `definitions` and `formulas` arrays must match the English count/order; translate
  `definition` / `name` / `when` (keep `term` in English with Spanish explanation in parentheses when
  helpful, e.g. "frontier (frontera)").

## B. Cheat-sheet translation — `data/i18n/cheatsheet.es.json`

```json
{
  "version": 1,
  "title": "…",
  "sections": [
    {"id": "search", "title": "…", "cards": [
      {"title": "…", "formula": "…", "points": ["…"], "trap": "…"}
    ]}
  ],
  "methodTable": {"title": "…", "head": ["…"], "rows": [["…"]]},
  "examPlan": [{"time": "…", "action": "…"}]
}
```
- Same section ids/order and card counts/order as `data/cheatsheet.json`; same `points` counts;
  same `methodTable.head` length and row count; same `examPlan` length (only `action` translated,
  `time` stays).
- Keep formulas/symbols/numbers unchanged; translate the words around them.

## C. What the lead does
- Renderer merge (`App.moduleText` extended for blocks/definitions/formulas), cheatsheet ES merge,
  remaining UI strings in app.js, validator/tests/QA, reviewer, deploy.
- Questions and their explanations stay in English (the exam language); Spanish mode explains this.

## D. Validation
`node tools/validate-visual.mjs` will check structure alignment (sections/blocks/types/array lengths,
definitions/formulas counts) and warn on untranslated text. The lead runs the language QA suite too.
