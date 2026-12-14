import { evaluate, formatNumber, interpolate, type Vars } from "./expr";
import { createRng, pick, randInt, shuffle, type Rng } from "./rng";
import type { Lesson, Question, Template } from "./types";

const MAX_ATTEMPTS = 200;
const CHOICE_COUNT = 4;

/** Sample params until every constraint holds, then compute derived values. */
function sampleVars(template: Template, rng: Rng): Vars {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const vars: Vars = {};
    for (const [name, spec] of Object.entries(template.params)) {
      vars[name] = "int" in spec ? randInt(rng, spec.int[0], spec.int[1]) : pick(rng, spec.oneOf);
    }
    for (const [name, expr] of Object.entries(template.derive)) {
      vars[name] = evaluate(expr, vars);
    }
    if (template.constraints.every((c) => evaluate(c, vars))) return vars;
  }
  throw new Error(`Template "${template.id}": no params satisfied constraints after ${MAX_ATTEMPTS} tries`);
}

function buildChoices(template: Template, vars: Vars, answer: string, rng: Rng): string[] {
  const wrong = new Set<string>();
  const allowNegative = Number(answer) < 0;
  for (const expr of template.distractors) {
    const n = evaluate(expr, vars);
    // A negative choice on a non-negative question is a giveaway, so drop it.
    if (n < 0 && !allowNegative) continue;
    const value = formatNumber(n);
    if (value !== answer) wrong.add(value);
  }
  // Pad with near-misses if the template's distractors collapsed into duplicates.
  const n = Number(answer);
  for (let offset = 1; wrong.size < CHOICE_COUNT - 1; offset++) {
    for (const candidate of [n + offset, n - offset]) {
      if (wrong.size < CHOICE_COUNT - 1 && candidate >= 0) wrong.add(formatNumber(candidate));
    }
  }
  return shuffle(rng, [answer, ...[...wrong].slice(0, CHOICE_COUNT - 1)]);
}

export function generateQuestion(template: Template, seed: number): Question {
  const rng = createRng(seed);
  const vars = sampleVars(template, rng);
  const answer = formatNumber(evaluate(template.answer, vars));
  const base = {
    id: `${template.id}#${seed}`,
    templateId: template.id,
    skillId: template.skill,
    seed,
    difficulty: template.difficulty,
    prompt: interpolate(template.prompt, vars),
    answer,
    explain: interpolate(template.explain, vars),
  };
  if (template.type === "multiple_choice") {
    return { ...base, kind: "multiple_choice", choices: buildChoices(template, vars, answer, rng) };
  }
  return { ...base, kind: "numeric" };
}

/**
 * Build a lesson's questions: spread evenly across its templates, in shuffled order,
 * with no repeated prompts.
 */
export function buildLesson(lesson: Lesson, templates: Map<string, Template>, seed: number): Question[] {
  const rng = createRng(seed);
  const pool = lesson.templates.map((id) => {
    const t = templates.get(id);
    if (!t) throw new Error(`Lesson "${lesson.id}" references unknown template "${id}"`);
    return t;
  });

  const order: Template[] = [];
  while (order.length < lesson.questionCount) order.push(...shuffle(rng, pool));
  order.length = lesson.questionCount;

  const seen = new Set<string>();
  const questions: Question[] = [];
  for (const template of order) {
    let q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1));
    for (let retry = 0; seen.has(q.prompt) && retry < 20; retry++) {
      q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1));
    }
    seen.add(q.prompt);
    questions.push(q);
  }
  return questions;
}
