/* ============================================================
   AI Final Exam — Study Hub · i18n.js
   Interface dictionary EN/ES + translation runtime.
   Loaded before app.js; exposes window.L10N.
   ============================================================ */
(function (root) {
  'use strict';

  const EN = {
    // shell
    'nav.home': 'Home', 'nav.learn': 'Learn', 'nav.practice': 'Practice', 'nav.exam': 'Mock exams',
    'nav.cheatsheet': 'Cheat sheet', 'nav.visual': 'Visual', 'nav.progress': 'Progress',
    'aria.theme': 'Toggle dark mode', 'aria.progress': 'Open progress', 'aria.menu': 'Menu',
    'lang.switchTo': 'Cambiar a español', 'lang.badge': 'ES',
    'lang.note': '',

    // common
    'common.exit': 'Exit', 'common.next': 'Next', 'common.previous': 'Previous', 'common.back': 'Back',
    'common.restart': 'Restart', 'common.play': 'Play', 'common.pause': 'Pause', 'common.speed': 'Speed',
    'common.marks': 'marks', 'common.marksOne': 'mark', 'common.question': 'Question', 'common.of': 'of',
    'common.step': 'Step', 'common.close': 'Close', 'common.continue': 'Continue', 'common.done': 'Done',
    'common.start': 'Start', 'common.skip': 'Skip', 'common.tryAgain': 'Try again',

    // home
    'home.heroTitle': 'Master the AI final, one decision at a time',
    'home.heroText': 'Every topic behind Papers B and C — search, minimax, rules and planning, Bayes, expected utility, machine learning and Q-learning — with worked examples, auto-checked practice and two full 100-mark mock exams.',
    'home.startPaperB': 'Start Paper B mock', 'home.studyNotes': 'Study notes', 'home.visualGuides': 'Visual guides',
    'home.about': 'Built from the two official preparation papers (Paper B and Paper C, each with its published answer key) for the first-year Fundamentals of Artificial Intelligence final exam. Study notes and exam questions stay in English so the terminology matches the exam; the interface and the visual guides can be switched to Spanish.', 'home.aboutLink': 'How to use it →',
    'home.sectionModules': 'Study modules', 'home.sectionExams': 'Mock exams', 'home.sectionTools': 'Quick tools',
    'home.sectionAbout': 'About this hub',
    'home.statAnswered': 'Practice answered', 'home.statAccuracy': 'Accuracy', 'home.statMocks': 'Mock exams',
    'home.statChecklist': 'Self-check', 'home.uniqueQuestions': 'unique questions', 'home.correctAnswers': 'correct answers',
    'home.best': 'best', 'home.checklistItems': 'checklist items',
    'home.recTitle': 'Recommended next step', 'home.quickMixed': 'Mixed quick quiz', 'home.quickMixedBody': '20 random questions from every module. Takes about 15 minutes.',
    'home.weakDrill': 'Weak-topic drill', 'home.weakDrillBody': 'Questions from the modules where your accuracy is lowest.',
    'home.mistakeReplay': 'Mistake replay', 'home.mistakeReplayBody': 'Questions you last answered incorrectly, so mistakes do not repeat.',
    'home.cheatSheet': 'One-page cheat sheet', 'home.cheatSheetBody': 'All formulas and decision rules in one printable page.',
    'home.visualTitle': 'New: step-by-step visual guides', 'home.visualBody': 'Watch BFS, DFS, UCS, A*, minimax and alpha-beta run step by step — see the frontier, the arithmetic and the decision at every step.',
    'home.openVisual': 'Open visual guides',

    // learn
    'learn.title': 'Study notes', 'learn.subtitle': 'Twelve short modules, written for this exam. Read the notes, answer the worked examples yourself, then drill the module questions.',
    'learn.searchPlaceholder': 'Search modules, e.g. Bayes, minimax, UCS…', 'learn.modules': 'modules',
    'learn.minRead': 'min read', 'learn.started': 'started', 'learn.answered': 'answered', 'learn.notStarted': 'Not started',

    // module page
    'module.notes': 'Notes', 'module.practice': 'Practice', 'module.checklist': 'Checklist', 'module.visualize': 'Visualize',
    'module.drill': 'Drill', 'module.quick5': 'Quick 5', 'module.questions': 'questions', 'module.accuracy': 'Accuracy', 'module.label': 'Module',
    'module.definitions': 'Key definitions', 'module.formulas': 'Formulas to memorise', 'module.examTips': 'Exam tips',
    'module.traps': 'Common traps', 'module.drillNow': 'Now drill these questions',

    // practice
    'practice.title': 'Practice', 'practice.subtitle': 'Every question is auto-checked against the official answer key. Wrong answers are saved so you can replay them.',
    'practice.sectionMixed': 'Mixed drills', 'practice.sectionByModule': 'Drill by module',
    'practice.quick10': 'Quick 10', 'practice.quick10Body': 'Ten random questions from all 12 modules — a fast warm-up.',
    'practice.mixed20': 'Mixed 20', 'practice.mixed20Body': 'Twenty random questions, roughly 15 minutes.',
    'practice.weak': 'Weak topics', 'practice.weakBody': 'Pull questions from your lowest-accuracy modules.',
    'practice.mistakes': 'Mistake replay', 'practice.mistakesBody': 'Questions you last answered incorrectly.',
    'practice.questionsLabel': 'Questions', 'practice.attemptedLabel': 'attempted', 'practice.mistakesLabel': 'Mistakes to replay',
    'practice.checksLabel': 'Checks done', 'practice.lastWrong': 'last answer wrong',

    // exams
    'exam.title': 'Mock exams', 'exam.subtitle': 'Two complete papers, 120 minutes and 100 marks each, exactly like the real exam. Objective questions are auto-marked; written answers are self-assessed with the official marking rubric.',
    'exam.rules': 'Exam rules', 'exam.time': 'Time', 'exam.timeBody': '120:00 countdown. The paper submits automatically at 0:00.',
    'exam.closedBook': 'Closed book', 'exam.closedBookBody': 'Try it with no notes — that is what makes the mock useful.',
    'exam.marking': 'Marking', 'exam.markingBody': 'MCQ + True/False + calculations + code output are auto-checked. Written answers use the exam rubric self-check.',
    'exam.navigation': 'Navigation', 'exam.navigationBody': 'Move freely between questions, flag questions for review, submit when ready.',
    'exam.section': 'Section', 'exam.questions': 'Questions', 'exam.total': 'Total', 'exam.attemptHistory': 'Attempt history',
    'exam.notAttempted': 'Not attempted', 'exam.bestScore': 'Your best', 'exam.startExam': 'Start exam', 'exam.retake': 'Retake',
    'exam.revise': 'Revise first', 'exam.beforeStart': 'Before you start',
    'exam.beforeStartBody': 'Find a quiet place, keep paper and a calculator ready, and do not open your notes. The timer starts when you click Start. Answers are saved in memory for this attempt only — submit before closing the tab.',
    'exam.startTimed': 'Start {n}-minute exam', 'exam.backToExams': 'Back to mock exams', 'exam.noAttempts': 'No attempts yet. Your results will be saved on this device.',
    'exam.attempt': 'attempt', 'exam.attempts': 'attempts',

    // quiz
    'quiz.check': 'Check answer', 'quiz.hint': 'Hint', 'quiz.skip': 'Skip', 'quiz.next': 'Next question',
    'quiz.finish': 'Finish drill', 'quiz.correct': 'Correct', 'quiz.incorrect': 'Incorrect',
    'quiz.partly': 'Partly correct — {c}/{t} parts', 'quiz.partial': 'Partial', 'quiz.selfAssessed': 'Self-assessed', 'quiz.correctAnswer': 'Correct answer', 'quiz.why': 'Why',
    'quiz.working': 'Working', 'quiz.modelAnswer': 'Model answer', 'quiz.markYourself': 'Mark yourself against the rubric',
    'quiz.reveal': 'Reveal model answer & rubric', 'quiz.saveSelf': 'Save self-assessment & next',
    'quiz.yourAnswer': 'Your answer', 'quiz.noAnswer': '(no answer)', 'quiz.reviewAll': 'Review every question',
    'quiz.sectionBreakdown': 'Section breakdown', 'quiz.submit': 'Submit exam', 'quiz.submitTitle': 'Submit the exam?',
    'quiz.submitBody': 'You answered {a} of {n} questions.{u} You cannot change answers after submitting.',
    'quiz.submitUnanswered': '{u} unanswered question(s) will score 0.', 'quiz.flag': 'Flag for review',
    'quiz.unflag': 'Unflag', 'quiz.answered': '{a}/{n} answered', 'quiz.questionMap': 'Question map',
    'quiz.unansweredNote': 'Unanswered questions score zero.',
    'quiz.selfGradingNote': 'Written answers ({m} marks) are self-assessed below — tick the rubric points you covered to update your score.',
    'quiz.autoMarkedNote': 'All auto-scorable questions were marked automatically.',
    'quiz.timeUp': 'TIME IS UP', 'quiz.timeUpBody': 'Your paper was submitted automatically. Good attempt — review every wrong answer below.',
    'quiz.retakePaper': 'Retake this paper', 'quiz.reviseModule': 'Revise {m}', 'quiz.result': 'result',
    'quiz.used': 'used', 'quiz.trace': 'See the step-by-step animation', 'quiz.traceHint': 'Opens a new visual guide with the same data.',
    'quiz.examInProgress': 'Finish or exit the current exam before changing language.',
    'quiz.leaveTitle': 'Leave the exam?', 'quiz.leaveBody': 'The timer is still running and every answer from this attempt will be lost. Leave anyway?',
    'quiz.leaveOk': 'Leave exam', 'quiz.keepWorking': 'Keep working',
    'quiz.checkFirst': 'Fill in your answer first', 'quiz.shortRevealFirst': 'Reveal the model answer first',
    'quiz.selfScore': 'Self-assessed score', 'quiz.accuracy': 'accuracy', 'quiz.answeredCount': 'answered',

    // visual
    'visual.title': 'Visual guides', 'visual.subtitle': 'Every algorithm as a step-by-step run: what the robot knows, what it computes and what it decides — with the exam answer at the end.',
    'visual.sectionSearch': 'Search and route planning', 'visual.sectionTree': 'Adversarial search', 'visual.sectionConcepts': 'Concept map: why and when',
    'visual.sectionGlossary': 'Glossary', 'visual.sectionCompare': 'Which method should you use?',
    'visual.watch': 'Watch step by step', 'visual.papers': 'Exam links', 'visual.relatedQuestions': 'Related exercises',
    'visual.relatedConcepts': 'Related concepts', 'visual.examAnswer': 'Exam answer', 'visual.assumptions': 'What the animation assumes',
    'visual.step': 'Step', 'visual.stepOf': 'Step {i} of {n}', 'visual.frontier': 'Frontier', 'visual.visited': 'Expanded (closed)',
    'visual.current': 'Current node', 'visual.path': 'Path', 'visual.goalNode': 'Goal', 'visual.startNode': 'Start',
    'visual.cost': 'Cost', 'visual.depth': 'Depth', 'visual.expanded': 'Nodes expanded', 'visual.finalPath': 'Final route',
    'visual.noFrontier': 'empty', 'visual.methodObjective': 'What this method is for', 'visual.whyBetter': 'Why/when it beats the alternatives',
    'visual.tracesFor': 'Visual guides for this module', 'visual.noTraces': 'Visual guides for this topic are coming in the next phase.',
    'visual.phaseExam': 'Part 1 — the examination calculation', 'visual.phaseRun': 'Part 2 — watch the algorithm do it',
    'visual.partOf': 'Part {a} of {b}', 'visual.replay': 'Replay', 'visual.compareDemo': 'Compare on the same map',
    'visual.result': 'Result', 'visual.prunedCount': '{n} pruned', 'visual.rootValue': 'root = {v}', 'visual.costShort': 'cost {v}', 'visual.edgesShort': '{n} edges', 'visual.node': 'Node', 'visual.route': 'Route', 'visual.partExam': 'Exam question (given frontier)', 'visual.partRun': 'Full graph run', 'visual.totalCost': 'total cost', 'visual.notFound': 'Visual guide not found', 'visual.choice': 'The robot chooses', 'visual.explore': 'Explore the step-by-step guide', 'visual.open': 'Open',
    'visual.langNote': 'The interface and the visual explanations are in Spanish. Study notes and exam questions stay in English because your exam is in English.',
    'visual.done': 'Trace complete', 'visual.zoom': 'Zoom', 'visual.zoomOut': 'Fit width', 'visual.nextStep': 'Next step', 'visual.prevStep': 'Previous step',

    // progress / cheatsheet / about headers
    'progress.title': 'Your progress', 'progress.subtitle': 'Saved on this device only — nothing is uploaded. Clearing browser data or using another device resets it.',
    'sheet.title': 'One-page cheat sheet', 'sheet.subtitle': 'Every formula, decision rule and trap from the two papers. Print it (or keep it open on your phone) for the final revision pass.',
    'about.title': 'About this study hub', 'about.subtitle': 'Built from the two official preparation papers for the final exam. Everything is on one static site, no account needed.',

    // trace narration (search)
    'trace.init.bfs': 'Start: add the start node {n} to the queue with depth 0.',
    'trace.init.dfs': 'Start: push the start node {n} onto the stack with depth 0.',
    'trace.init.ucs': 'Start: add the start node {n} to the priority queue with g = 0.',
    'trace.init.astar': 'Start: add the start node {n} to the priority queue with g = 0, h = {h}, so f = {f}.',
    'trace.pop.bfs': 'Remove {n} from the front of the queue (depth {d}) and expand it.',
    'trace.pop.dfs': 'Pop {n} from the top of the stack (depth {d}) and expand it.',
    'trace.pop.ucs': 'Pop the frontier node with the smallest g: {n} (g = {g}).',
    'trace.pop.astar': 'Pop the frontier node with the smallest f: {n} (f = {f} = g {g} + h {h}).',
    'trace.discover.bfs': 'Neighbour {m} is new: add it to the queue at depth {d}.',
    'trace.discover.dfs': 'Neighbour {m} is new: push it onto the stack at depth {d}.',
    'trace.discover.ucs': 'New route to {m}: g({m}) = g({n}) + cost {c} = {g}. Add it to the frontier.',
    'trace.discover.astar': 'New route to {m}: g = g({n}) + {c} = {g}; h = {h}; f = {g} + {h} = {f}. Add it to the frontier.',
    'trace.relax': 'A cheaper route to {m} was found: g improves from {old} to {g}. Replace the old frontier entry.',
    'trace.skip': '{m} is already expanded with g = {old} (no improvement), so this edge changes nothing.',
    'trace.stale': 'This frontier entry ({n}) is stale: a cheaper route to {n} is already known, so discard it.',
    'trace.goal': 'Pop the goal {n}: this is the cheapest complete route for UCS/A*, so the search stops. Total cost = {g}.',
    'trace.goal.bfs': 'Pop the goal {n}: BFS stops at the shallowest goal, so this route has the fewest edges ({g}).',
    'trace.goal.dfs': 'Pop the goal {n}: DFS stops at the first goal it reaches, without a cost guarantee.',
    'trace.done': 'Finished. Final route {path}, total cost {cost}.',
    'trace.route.calc': 'Route {id}: {sum} = {total}.',
    'trace.route.pick': 'The smallest total is {id} = {total}, so the exam answer is {id}.',
    'trace.frontier.calc': 'f({node}) = g {g} + h {h} = {f}.',
    'trace.frontier.pick': 'The smallest f is {f} at {node}, so A* expands {node} first.',
    'trace.none': 'No more nodes to expand.',
    'trace.tie': 'Tie with {list}: the alphabetical tie-break makes {n} first.',
    'trace.skip.closed': '{m} is already expanded with g = {old} (no improvement), so this edge changes nothing.',
    'trace.skip.frontier': '{m} is already in the frontier with g = {old} (a cheaper or equal route exists), so this edge adds nothing.',
    // trace narration (trees)
    'trace.tree.leaf': 'Leaf {label}: utility = {v}.',
    'trace.tree.backup.min': '{label}: MIN of the children ({vals}) = {v}.',
    'trace.tree.backup.max': '{label}: MAX of the children ({vals}) = {v}.',
    'trace.tree.alpha': '{label}: alpha = max(alpha, {v}) = {a}.',
    'trace.tree.beta': '{label}: beta = min(beta, {v}) = {b}.',
    'trace.tree.prune': 'At {label}: beta {b} ≤ alpha {a}, so the parent already has a better option — prune the remaining children.',
    'trace.tree.done': 'Root value = {v}.',
    'trace.tree.novalue': 'Utility {v}',
    'trace.tree.expand': 'Visit {label}.',
    'trace.tree.leafvalue': 'Leaf value {v}.',
  };

  const ES = {
    'nav.home': 'Inicio', 'nav.learn': 'Aprender', 'nav.practice': 'Practicar', 'nav.exam': 'Exámenes',
    'nav.cheatsheet': 'Chuleta', 'nav.visual': 'Visual', 'nav.progress': 'Progreso',
    'aria.theme': 'Cambiar modo oscuro', 'aria.progress': 'Abrir progreso', 'aria.menu': 'Menú',
    'lang.switchTo': 'Switch to English', 'lang.badge': 'EN',
    'lang.note': 'Interfaz y guías visuales en español. Las notas y preguntas se mantienen en inglés porque tu examen es en inglés.',

    'common.exit': 'Salir', 'common.next': 'Siguiente', 'common.previous': 'Anterior', 'common.back': 'Volver',
    'common.restart': 'Reiniciar', 'common.play': 'Reproducir', 'common.pause': 'Pausa', 'common.speed': 'Velocidad',
    'common.marks': 'puntos', 'common.marksOne': 'punto', 'common.question': 'Pregunta', 'common.of': 'de',
    'common.step': 'Paso', 'common.close': 'Cerrar', 'common.continue': 'Continuar', 'common.done': 'Listo',
    'common.start': 'Empezar', 'common.skip': 'Saltar', 'common.tryAgain': 'Intentar de nuevo',

    'home.heroTitle': 'Domina el examen de IA, decisión a decisión',
    'home.heroText': 'Todos los temas de los Papers B y C — búsqueda, minimax, reglas y planificación, Bayes, utilidad esperada, aprendizaje automático y Q-learning — con ejemplos resueltos, práctica autocorregida y dos exámenes simulacro completos de 100 puntos.',
    'home.startPaperB': 'Empezar simulacro Paper B', 'home.studyNotes': 'Apuntes', 'home.visualGuides': 'Guías visuales',
    'home.about': 'Construida a partir de los dos exámenes oficiales de preparación (Paper B y Paper C, cada uno con su solucionario publicado) del examen final de Fundamentos de Inteligencia Artificial de primer año. Los apuntes y las preguntas se mantienen en inglés para que la terminología coincida con el examen; la interfaz y las guías visuales pueden cambiarse a español.', 'home.aboutLink': 'Cómo usarla →',
    'home.sectionModules': 'Módulos de estudio', 'home.sectionExams': 'Exámenes simulacro', 'home.sectionTools': 'Herramientas rápidas',
    'home.sectionAbout': 'Sobre esta guía',
    'home.statAnswered': 'Preguntas practicadas', 'home.statAccuracy': 'Precisión', 'home.statMocks': 'Simulacros',
    'home.statChecklist': 'Autoevaluación', 'home.uniqueQuestions': 'preguntas únicas', 'home.correctAnswers': 'respuestas correctas',
    'home.best': 'mejor', 'home.checklistItems': 'elementos de la lista de autoevaluación',
    'home.recTitle': 'Siguiente paso recomendado', 'home.quickMixed': 'Quiz mixto rápido', 'home.quickMixedBody': '20 preguntas aleatorias de todos los módulos. Unos 15 minutos.',
    'home.weakDrill': 'Repaso de temas débiles', 'home.weakDrillBody': 'Preguntas de los módulos donde tu precisión es más baja.',
    'home.mistakeReplay': 'Repetir errores', 'home.mistakeReplayBody': 'Preguntas que fallaste la última vez, para no repetir errores.',
    'home.cheatSheet': 'Chuleta de una página', 'home.cheatSheetBody': 'Todas las fórmulas y reglas de decisión en una página imprimible.',
    'home.visualTitle': 'Nuevo: guías visuales paso a paso', 'home.visualBody': 'Mira BFS, DFS, UCS, A*, minimax y alfa-beta ejecutarse paso a paso: la frontera, las cuentas y la decisión en cada paso.',
    'home.openVisual': 'Abrir guías visuales',

    'learn.title': 'Apuntes de estudio', 'learn.subtitle': 'Doce módulos cortos, escritos para este examen. Lee los apuntes, rehaz los ejemplos en papel y practica las preguntas del módulo.',
    'learn.searchPlaceholder': 'Buscar módulos: Bayes, minimax, UCS…', 'learn.modules': 'módulos',
    'learn.minRead': 'min de lectura', 'learn.started': 'empezados', 'learn.answered': 'respondidas', 'learn.notStarted': 'Sin empezar',

    'module.notes': 'Apuntes', 'module.practice': 'Práctica', 'module.checklist': 'Checklist', 'module.visualize': 'Visualizar',
    'module.drill': 'Practicar', 'module.quick5': '5 rápidas', 'module.questions': 'preguntas', 'module.accuracy': 'Precisión', 'module.label': 'Módulo',
    'module.definitions': 'Definiciones clave', 'module.formulas': 'Fórmulas que memorizar', 'module.examTips': 'Consejos de examen',
    'module.traps': 'Errores típicos', 'module.drillNow': 'Ahora practica estas preguntas',

    'practice.title': 'Práctica', 'practice.subtitle': 'Cada pregunta se corrige con la clave oficial. Las respuestas falladas se guardan para repetirlas.',
    'practice.sectionMixed': 'Prácticas mixtas', 'practice.sectionByModule': 'Practicar por módulo',
    'practice.quick10': 'Rápida 10', 'practice.quick10Body': 'Diez preguntas aleatorias de los 12 módulos: un calentamiento rápido.',
    'practice.mixed20': 'Mixta 20', 'practice.mixed20Body': 'Veinte preguntas aleatorias, unos 15 minutos.',
    'practice.weak': 'Temas débiles', 'practice.weakBody': 'Preguntas de los módulos con menor precisión.',
    'practice.mistakes': 'Repetir errores', 'practice.mistakesBody': 'Preguntas que fallaste la última vez.',
    'practice.questionsLabel': 'Preguntas', 'practice.attemptedLabel': 'intentadas', 'practice.mistakesLabel': 'Errores por repetir',
    'practice.checksLabel': 'Comprobaciones hechas', 'practice.lastWrong': 'última respuesta incorrecta',

    'exam.title': 'Exámenes simulacro', 'exam.subtitle': 'Dos exámenes completos, 120 minutos y 100 puntos cada uno, como el examen real. Las preguntas objetivas se corrigen solas; las escritas se autoevalúan con la rúbrica oficial.',
    'exam.rules': 'Reglas del examen', 'exam.time': 'Tiempo', 'exam.timeBody': 'Cuenta atrás de 120:00. El examen se entrega solo al llegar a 0:00.',
    'exam.closedBook': 'Sin apuntes', 'exam.closedBookBody': 'Hazlo sin apuntes: eso es lo que hace útil el simulacro.',
    'exam.marking': 'Corrección', 'exam.markingBody': 'MCQ + Verdadero/Falso + cálculos + salida de código se corrigen solos. Las respuestas escritas usan la rúbrica oficial.',
    'exam.navigation': 'Navegación', 'exam.navigationBody': 'Muévete libremente, marca preguntas para revisar y entrega cuando quieras.',
    'exam.section': 'Sección', 'exam.questions': 'Preguntas', 'exam.total': 'Total', 'exam.attemptHistory': 'Historial de intentos',
    'exam.notAttempted': 'Sin intentar', 'exam.bestScore': 'Tu mejor', 'exam.startExam': 'Empezar examen', 'exam.retake': 'Repetir',
    'exam.revise': 'Repasar primero', 'exam.beforeStart': 'Antes de empezar',
    'exam.beforeStartBody': 'Busca un sitio tranquilo, ten papel y calculadora a mano y no abras los apuntes. El cronómetro empieza al pulsar Empezar. Las respuestas se guardan en memoria solo para este intento: entrega antes de cerrar la pestaña.',
    'exam.startTimed': 'Empezar examen de {n} minutos', 'exam.backToExams': 'Volver a simulacros', 'exam.noAttempts': 'Aún no hay intentos. Tus resultados se guardan en este dispositivo.',
    'exam.attempt': 'intento', 'exam.attempts': 'intentos',

    'quiz.check': 'Comprobar respuesta', 'quiz.hint': 'Pista', 'quiz.skip': 'Saltar', 'quiz.next': 'Siguiente pregunta',
    'quiz.finish': 'Terminar práctica', 'quiz.correct': 'Correcto', 'quiz.incorrect': 'Incorrecto',
    'quiz.partly': 'Parcialmente correcto — {c}/{t} partes', 'quiz.partial': 'Parcial', 'quiz.selfAssessed': 'Autoevaluada', 'quiz.correctAnswer': 'Respuesta correcta', 'quiz.why': 'Por qué',
    'quiz.working': 'Desarrollo', 'quiz.modelAnswer': 'Respuesta modelo', 'quiz.markYourself': 'Evalúate con la rúbrica',
    'quiz.reveal': 'Ver respuesta modelo y rúbrica', 'quiz.saveSelf': 'Guardar autoevaluación y continuar',
    'quiz.yourAnswer': 'Tu respuesta', 'quiz.noAnswer': '(sin respuesta)', 'quiz.reviewAll': 'Revisa todas las preguntas',
    'quiz.sectionBreakdown': 'Resultado por secciones', 'quiz.submit': 'Entregar examen', 'quiz.submitTitle': '¿Entregar el examen?',
    'quiz.submitBody': 'Has respondido {a} de {n} preguntas.{u} No podrás cambiar respuestas después de entregar.',
    'quiz.submitUnanswered': ' {u} pregunta(s) sin responder valdrán 0.', 'quiz.flag': 'Marcar para revisar',
    'quiz.unflag': 'Quitar marca', 'quiz.answered': '{a}/{n} respondidas', 'quiz.questionMap': 'Mapa de preguntas',
    'quiz.unansweredNote': 'Las preguntas sin responder valen cero.',
    'quiz.selfGradingNote': 'Las respuestas escritas ({m} puntos) se autoevalúan abajo: marca los puntos de la rúbrica que cubriste para actualizar tu nota.',
    'quiz.autoMarkedNote': 'Las preguntas objetivas se corrigieron automáticamente.',
    'quiz.timeUp': 'TIEMPO AGOTADO', 'quiz.timeUpBody': 'Tu examen se entregó automáticamente. Buen intento: revisa todos los errores abajo.',
    'quiz.retakePaper': 'Repetir este examen', 'quiz.reviseModule': 'Repasar {m}', 'quiz.result': 'resultado',
    'quiz.used': 'usados', 'quiz.trace': 'Ver la animación paso a paso',  'quiz.traceHint': 'Abre una guía visual con los mismos datos.',
    'quiz.examInProgress': 'Termina o sal del examen actual antes de cambiar de idioma.',
    'quiz.leaveTitle': '¿Salir del examen?', 'quiz.leaveBody': 'El cronómetro sigue corriendo y se perderán todas las respuestas de este intento. ¿Salir igualmente?',
    'quiz.leaveOk': 'Salir del examen', 'quiz.keepWorking': 'Seguir',
    'quiz.checkFirst': 'Rellena tu respuesta primero', 'quiz.shortRevealFirst': 'Primero muestra la respuesta modelo',
    'quiz.selfScore': 'Nota autoevaluada', 'quiz.accuracy': 'precisión', 'quiz.answeredCount': 'respondidas',

    'visual.title': 'Guías visuales', 'visual.subtitle': 'Cada algoritmo como una ejecución paso a paso: lo que el robot sabe, lo que calcula y lo que decide, con la respuesta de examen al final.',
    'visual.sectionSearch': 'Búsqueda y planificación de rutas', 'visual.sectionTree': 'Búsqueda adversarial', 'visual.sectionConcepts': 'Mapa conceptual: por qué y cuándo',
    'visual.sectionGlossary': 'Glosario', 'visual.sectionCompare': '¿Qué método debes usar?',
    'visual.watch': 'Ver paso a paso', 'visual.papers': 'Enlaces al examen', 'visual.relatedQuestions': 'Ejercicios relacionados',
    'visual.relatedConcepts': 'Conceptos relacionados', 'visual.examAnswer': 'Respuesta de examen', 'visual.assumptions': 'Supuestos de la animación',
    'visual.step': 'Paso', 'visual.stepOf': 'Paso {i} de {n}', 'visual.frontier': 'Frontera', 'visual.visited': 'Expandidos (cerrados)',
    'visual.current': 'Nodo actual', 'visual.path': 'Camino', 'visual.goalNode': 'Objetivo', 'visual.startNode': 'Inicio',
    'visual.cost': 'Coste', 'visual.depth': 'Profundidad', 'visual.expanded': 'Nodos expandidos', 'visual.finalPath': 'Ruta final',
    'visual.noFrontier': 'vacía', 'visual.methodObjective': 'Para qué sirve este método', 'visual.whyBetter': 'Por qué/cuándo es mejor que sus alternativas',
    'visual.tracesFor': 'Guías visuales de este módulo', 'visual.noTraces': 'Las guías visuales de este tema llegan en la siguiente fase.',
    'visual.phaseExam': 'Parte 1 — el cálculo del examen', 'visual.phaseRun': 'Parte 2 — mira cómo lo hace el algoritmo',
    'visual.partOf': 'Parte {a} de {b}', 'visual.replay': 'Repetir', 'visual.compareDemo': 'Comparar en el mismo mapa',
    'visual.result': 'Resultado', 'visual.prunedCount': '{n} podados', 'visual.rootValue': 'raíz = {v}', 'visual.costShort': 'coste {v}', 'visual.edgesShort': '{n} aristas', 'visual.node': 'Nodo', 'visual.route': 'Ruta', 'visual.partExam': 'Pregunta del examen (frontera dada)', 'visual.partRun': 'Ejecución sobre el grafo', 'visual.totalCost': 'coste total', 'visual.notFound': 'Guía visual no encontrada', 'visual.choice': 'El robot elige', 'visual.explore': 'Explorar la guía paso a paso', 'visual.open': 'Abrir',
    'visual.langNote': 'La interfaz y las explicaciones visuales están en español. Los apuntes y las preguntas se mantienen en inglés porque tu examen es en inglés.',
    'visual.done': 'Traza completa', 'visual.zoom': 'Ampliar', 'visual.zoomOut': 'Ajustar', 'visual.nextStep': 'Siguiente paso', 'visual.prevStep': 'Paso anterior',

    'progress.title': 'Tu progreso', 'progress.subtitle': 'Se guarda solo en este dispositivo: no se sube nada. Si borras los datos del navegador o cambias de dispositivo, se reinicia.',
    'sheet.title': 'Chuleta de una página', 'sheet.subtitle': 'Todas las fórmulas, reglas de decisión y trampas de los dos exámenes. Imprímela (o tenla abierta en el móvil) para el repaso final.',
    'about.title': 'Sobre esta guía de estudio', 'about.subtitle': 'Construida a partir de los dos exámenes oficiales de preparación. Todo en un sitio estático, sin cuenta.',

    'trace.init.bfs': 'Inicio: añade el nodo inicial {n} a la cola con profundidad 0.',
    'trace.init.dfs': 'Inicio: apila el nodo inicial {n} en la pila con profundidad 0.',
    'trace.init.ucs': 'Inicio: añade el nodo inicial {n} a la cola de prioridad con g = 0.',
    'trace.init.astar': 'Inicio: añade el nodo inicial {n} a la cola de prioridad con g = 0, h = {h}, así que f = {f}.',
    'trace.pop.bfs': 'Quita {n} del frente de la cola (profundidad {d}) y expándelo.',
    'trace.pop.dfs': 'Saca {n} de la cima de la pila (profundidad {d}) y expándelo.',
    'trace.pop.ucs': 'Extrae el nodo de la frontera con menor g: {n} (g = {g}).',
    'trace.pop.astar': 'Extrae el nodo de la frontera con menor f: {n} (f = {f} = g {g} + h {h}).',
    'trace.discover.bfs': 'El vecino {m} es nuevo: añádelo a la cola con profundidad {d}.',
    'trace.discover.dfs': 'El vecino {m} es nuevo: apílalo en la pila con profundidad {d}.',
    'trace.discover.ucs': 'Nueva ruta a {m}: g({m}) = g({n}) + coste {c} = {g}. Añádelo a la frontera.',
    'trace.discover.astar': 'Nueva ruta a {m}: g = g({n}) + {c} = {g}; h = {h}; f = {g} + {h} = {f}. Añádelo a la frontera.',
    'trace.relax': 'Se ha encontrado una ruta más barata a {m}: g mejora de {old} a {g}. Sustituye la entrada antigua de la frontera.',
    'trace.skip': '{m} ya está expandido con g = {old} (no mejora), así que esta arista no cambia nada.',
    'trace.stale': 'Esta entrada de la frontera ({n}) está obsoleta: ya se conoce una ruta más barata a {n}, así que se descarta.',
    'trace.goal': 'Extrae el objetivo {n}: es la ruta completa más barata para UCS/A*, así que la búsqueda termina. Coste total = {g}.',
    'trace.goal.bfs': 'Extrae el objetivo {n}: BFS se detiene en el objetivo menos profundo, así que esta ruta tiene el menor número de aristas ({g}).',
    'trace.goal.dfs': 'Extrae el objetivo {n}: DFS se detiene en el primer objetivo que alcanza, sin garantía de coste.',
    'trace.done': 'Fin. Ruta final {path}, coste total {cost}.',
    'trace.route.calc': 'Ruta {id}: {sum} = {total}.',
    'trace.route.pick': 'El total menor es {id} = {total}, así que la respuesta del examen es {id}.',
    'trace.frontier.calc': 'f({node}) = g {g} + h {h} = {f}.',
    'trace.frontier.pick': 'El menor f es {f} en {node}, así que A* expande {node} primero.',
    'trace.none': 'No quedan nodos por expandir.',
    'trace.tie': 'Empate con {list}: el desempate alfabético hace que {n} sea el primero.',
    'trace.skip.closed': '{m} ya está expandido con g = {old} (no mejora), así que esta arista no cambia nada.',
    'trace.skip.frontier': '{m} ya está en la frontera con g = {old} (existe una ruta más barata o igual), así que esta arista no aporta nada.',
    'trace.tree.leaf': 'Hoja {label}: utilidad = {v}.',
    'trace.tree.backup.min': '{label}: MIN de los hijos ({vals}) = {v}.',
    'trace.tree.backup.max': '{label}: MAX de los hijos ({vals}) = {v}.',
    'trace.tree.alpha': '{label}: alpha = max(alpha, {v}) = {a}.',
    'trace.tree.beta': '{label}: beta = min(beta, {v}) = {b}.',
    'trace.tree.prune': 'En {label}: beta {b} ≤ alpha {a}, el padre ya tiene una opción mejor: poda los hijos restantes.',
    'trace.tree.done': 'Valor de la raíz = {v}.',
    'trace.tree.novalue': 'Utilidad {v}',
    'trace.tree.expand': 'Visita {label}.',
    'trace.tree.leafvalue': 'Valor de hoja {v}.',
  };

  const L10N = {
    lang: 'en',
    dict: { en: EN, es: ES },
    init(lang) { this.lang = lang === 'es' ? 'es' : 'en'; return this.lang; },
    setLang(lang) { this.lang = lang === 'es' ? 'es' : 'en'; },
    t(key, params) {
      const table = this.dict[this.lang] || EN;
      let s = table[key];
      if (s === undefined || s === '') s = EN[key];
      if (s === undefined) return key;
      if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
      return s;
    },
    pick(obj) {
      if (obj == null) return '';
      if (typeof obj === 'string') return obj;
      return obj[this.lang] || obj.en || '';
    },
    has(key) { return (this.dict[this.lang] || {})[key] !== undefined || EN[key] !== undefined; },
    /** Translate static shell elements marked with data-i18n / data-i18n-aria / data-i18n-title / data-i18n-ph. */
    applyToDom(rootEl) {
      const scope = rootEl || document;
      scope.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = this.t(el.getAttribute('data-i18n')); });
      scope.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', this.t(el.getAttribute('data-i18n-aria'))); });
      scope.querySelectorAll('[data-i18n-title]').forEach((el) => { el.setAttribute('title', this.t(el.getAttribute('data-i18n-title'))); });
      scope.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.setAttribute('placeholder', this.t(el.getAttribute('data-i18n-ph'))); });
    },
  };

  root.L10N = L10N;
})(typeof window !== 'undefined' ? window : globalThis);
