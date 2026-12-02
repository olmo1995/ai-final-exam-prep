# SPEC — Phase 3 (rules & planning traces)

Local internal spec (gitignored). Read together with SPEC_VISUAL.md §2 (bilingual rules) and §1 (goal).
The lead's generators (assets/traces.js) compute the steps; JSON files contain problem data + bilingual labels.

## A. `kind: "rules"` — forward-chaining rule engine

```json
{
  "id": "rules-forward-paper-b",
  "kind": "rules",
  "module": "m06",
  "papers": ["Paper B §I.6", "Paper B §I.7"],
  "questionIds": ["pb-mcq-06", "pc-mcq-07"],
  "title": {"en": "Forward chaining fires rules", "es": "El encadenamiento hacia delante dispara reglas"},
  "subtitle": {"en": "Facts and IF–THEN rules, fired one at a time", "es": "Hechos y reglas SI–ENTONCES, disparadas una a una"},
  "question": {"en": "Which rules fire, and what action is inferred?", "es": "¿Qué reglas se disparan y qué acción se infiere?"},
  "assumptions": [{"en": "A rule fires only when every condition is already known; fired rules do not fire twice.", "es": "Una regla se dispara solo cuando todas sus condiciones ya se conocen; una regla disparada no se repite."}],
  "facts": [
    {"id": "person_ahead", "label": {"en": "a person is ahead", "es": "hay una persona delante"}, "initial": true},
    {"id": "battery_low", "label": {"en": "battery is low", "es": "la batería está baja"}, "initial": false}
  ],
  "rules": [
    {"id": "r1", "label": {"en": "If a person is ahead → slow down", "es": "Si hay una persona delante → reducir la velocidad"},
     "if": ["person_ahead"], "add": ["slow"], "action": {"en": "slow down", "es": "reducir la velocidad"}},
    {"id": "r2", "label": {"en": "If battery is low → charge", "es": "Si la batería está baja → cargar"},
     "if": ["battery_low"], "add": ["charging"], "action": {"en": "charge", "es": "cargar"}}
  ]
}
```

Rules:
- `facts`: 2–8; ids lowercase snake_case; each with bilingual label and boolean `initial`.
- `rules`: 2–6; `if` = 1–3 existing fact ids; `add` = 0–2 new or existing fact ids; optional `action` bilingual.
- A fired rule is never fired again (forward chaining to a fixed point).
- Do not edit index.json.

Required data (conceptual exam topics, no official numbers):
1. `rules-forward-paper-b` — facts: person_ahead=true, battery_low=false; rules in the order
   person_ahead→slow, battery_low→charge, battery_low AND slow→seek_charger, person_ahead→wait
   (adds "wait"). The trace shows the first two rules checked, r1 firing, the chain r3 becoming
   satisfiable, and the inferred actions. module m06; questionIds ["pb-mcq-06", "pc-mcq-07"].
2. `rules-forward-paper-c` — facts: congestion_ahead=true, road_wet=false; rules:
   congestion→choose_side_road, wet→increase_distance, congestion AND choose_side_road→report_delay.
   module m06; questionIds ["pc-mcq-01", "pb-mcq-06"]. Bilingual labels must use the paper's vocabulary
   (rule-based inference, IF–THEN, condition, forward chaining).

## B. `kind: "planning"` — actions with preconditions and effects

```json
{
  "id": "planning-deliver-paper-b",
  "kind": "planning",
  "module": "m06",
  "papers": ["Paper B §I.7", "Paper C §I.6"],
  "questionIds": ["pb-mcq-07", "pc-mcq-06"],
  "title": {"en": "Plan: collect, then deliver", "es": "Plan: recoger y después entregar"},
  "subtitle": {"en": "Preconditions checked before every action; effects update the state", "es": "Precondiciones comprobadas antes de cada acción; los efectos actualizan el estado"},
  "question": {"en": "Which actions are legal, in what order, and why?", "es": "¿Qué acciones son legales, en qué orden y por qué?"},
  "assumptions": [{"en": "An action is legal only when all its preconditions hold; its effects are applied immediately.", "es": "Una acción es legal solo si todas sus precondiciones se cumplen; sus efectos se aplican de inmediato."}],
  "facts": [
    {"id": "at_library", "label": {"en": "robot is at the library", "es": "el robot está en la biblioteca"}, "initial": true},
    {"id": "package_at_library", "label": {"en": "package is at the library", "es": "el paquete está en la biblioteca"}, "initial": true},
    {"id": "has_package", "label": {"en": "robot is carrying the package", "es": "el robot lleva el paquete"}, "initial": false},
    {"id": "at_classroom", "label": {"en": "robot is at the classroom", "es": "el robot está en el aula"}, "initial": false},
    {"id": "delivered", "label": {"en": "package delivered", "es": "paquete entregado"}, "initial": false}
  ],
  "actions": [
    {"id": "pick", "label": {"en": "Pick up the package", "es": "Recoger el paquete"}, "pre": ["at_library", "package_at_library"], "add": ["has_package"], "del": []},
    {"id": "move", "label": {"en": "Move to the classroom", "es": "Ir al aula"}, "pre": ["has_package"], "add": ["at_classroom"], "del": ["at_library"]},
    {"id": "deliver", "label": {"en": "Deliver the package", "es": "Entregar el paquete"}, "pre": ["has_package", "at_classroom"], "add": ["delivered"], "del": []}
  ],
  "plan": ["pick", "move", "deliver"],
  "goal": ["delivered"]
}
```

Rules:
- `facts` 3–8, `actions` 2–5 (ids snake_case; each has `pre` 1–3 fact ids, `add` 0–2, `del` 0–2),
  optional `goal` array (defaults to last action's adds), `plan` = ordered action ids (the intended plan).
- Never edit index.json.

Required data:
3. `planning-deliver-paper-b` — exactly the example above (collect textbook/package before delivering:
   Paper B §I.7 "can deliver only after collecting"), module m06, questionIds ["pb-mcq-07", "pc-mcq-06"].

## Style
- Every user-visible string is bilingual `{en, es}`; natural Spanish, English exam terms in parentheses on
  first use (e.g. "encadenamiento hacia delante (forward chaining)", "precondición (precondition)").
- No HTML/LaTeX. Keep facts/actions ids as given. Validate with `node tools/validate-visual.mjs`
  (the lead extends it for these kinds in parallel; retry before finishing).

## Out of scope (lead builds)
- Comparison arena page (`#/compare`) and "predict the next step" mode in the trace player.
