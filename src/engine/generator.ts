import Fraction from "fraction.js";
import { evaluate, formatValue, interpolate, type Vars } from "./expr";
import { createRng, pick, randInt, shuffle, type Rng } from "./rng";
import type { Lesson, NumberFormat, Question, Template } from "./types";

const MAX_ATTEMPTS = 300;
const CHOICE_COUNT = 4;
const MAX_NUMBER_LINE_TICKS = 24;
const EPS = 1e-9;

/** Draw param values and compute the derived ones. Does not check constraints. */
function drawVars(template: Template, rng: Rng): Vars {
  const vars: Vars = {};
  for (const [name, spec] of Object.entries(template.params)) {
    vars[name] = "int" in spec ? randInt(rng, spec.int[0], spec.int[1]) : pick(rng, spec.oneOf);
  }
  for (const [name, expr] of Object.entries(template.derive)) vars[name] = evaluate(expr, vars);
  return vars;
}

const meetsConstraints = (template: Template, vars: Vars) => template.constraints.every((c) => evaluate(c, vars));

/**
 * Keep drawing until the constraints hold AND build() accepts the result (returns non-null).
 * build() is where each question kind rejects samples it can't use, e.g. duplicate list items.
 */
function sampleUntil<T>(template: Template, rng: Rng, build: (vars: Vars) => T | null): T {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const vars = drawVars(template, rng);
    if (!meetsConstraints(template, vars)) continue;
    const built = build(vars);
    if (built !== null) return built;
  }
  throw new Error(`Template "${template.id}": no params satisfied constraints after ${MAX_ATTEMPTS} tries`);
}

const isInt = (n: number) => Math.abs(n - Math.round(n)) < EPS;

function buildChoices(distractors: number[], answerValue: number, format: NumberFormat, rng: Rng): string[] {
  const answer = formatValue(answerValue, format);
  const allowNegative = answerValue < 0;
  const wrong = new Set<string>();
  const add = (n: number) => {
    if (!Number.isFinite(n) || (n < 0 && !allowNegative) || wrong.size >= CHOICE_COUNT - 1) return;
    const text = formatValue(n, format);
    if (text !== answer) wrong.add(text);
  };
  // A negative choice on a non-negative question is a giveaway, so add() drops it.
  distractors.forEach(add);
  // Pad with plausible near-misses if the template's distractors collapsed into duplicates.
  const pads =
    format === "frac"
      ? [answerValue * 2, answerValue / 2, 1 - answerValue, answerValue + 1, answerValue + 0.5, answerValue / 3]
      : [1, 2, 3, 4, 5, 6].flatMap((d) => [answerValue + d, answerValue - d]);
  pads.forEach(add);
  return shuffle(rng, [answer, ...wrong]);
}

/** Shuffle, but never hand back the list already in the right order. */
function shuffleAway<T>(rng: Rng, items: T[]): T[] {
  for (let i = 0; i < 20; i++) {
    const out = shuffle(rng, items);
    if (out.some((x, j) => x !== items[j])) return out;
  }
  return [...items].reverse();
}

export function generateQuestion(template: Template, seed: number): Question {
  const rng = createRng(seed);
  const base = (vars: Vars) => ({
    id: `${template.id}#${seed}`,
    templateId: template.id,
    skillId: template.skill,
    seed,
    difficulty: template.difficulty,
    prompt: interpolate(template.prompt, vars),
    explain: interpolate(template.explain, vars),
  });

  switch (template.type) {
    case "multiple_choice":
      return sampleUntil(template, rng, (vars) => {
        const value = evaluate(template.answer, vars);
        const choices = buildChoices(template.distractors.map((d) => evaluate(d, vars)), value, template.answerFormat, rng);
        if (choices.length < CHOICE_COUNT) return null;
        return { ...base(vars), kind: "multiple_choice", answer: formatValue(value, template.answerFormat), choices };
      });

    case "numeric":
      return sampleUntil(template, rng, (vars) => ({
        ...base(vars),
        kind: "numeric",
        answer: formatValue(evaluate(template.answer, vars), template.answerFormat),
      }));

    case "fill_blank":
      return sampleUntil(template, rng, (vars) => {
        const b = base(vars);
        const [before, after] = b.prompt.split("__");
        return { ...b, kind: "fill_blank", before, after, answer: formatValue(evaluate(template.answer, vars), template.answerFormat) };
      });

    case "drag_order":
      return sampleUntil(template, rng, (vars) => {
        let correct: string[];
        if (template.order === "given") {
          correct = template.items.map((t) => interpolate(t, vars));
        } else {
          const values = template.items.map((e) => evaluate(e, vars));
          values.sort((a, b) => (template.order === "asc" ? a - b : b - a));
          correct = values.map((v) => formatValue(v, template.itemFormat));
        }
        if (new Set(correct).size !== correct.length) return null; // ties make the order ambiguous
        return { ...base(vars), kind: "drag_order", items: shuffleAway(rng, correct), answer: JSON.stringify(correct) };
      });

    case "number_line":
      return sampleUntil(template, rng, (vars) => {
        const [min, max, step, value] = [template.min, template.max, template.step, template.answer].map((e) => evaluate(e, vars));
        const ticks = (max - min) / step;
        const onGrid = isInt((value - min) / step);
        if (!(step > 0 && max > min && isInt(ticks) && ticks <= MAX_NUMBER_LINE_TICKS)) return null;
        if (value < min - EPS || value > max + EPS || !onGrid) return null;
        return {
          ...base(vars),
          kind: "number_line",
          min,
          max,
          step,
          labelFormat: template.labelFormat,
          answer: formatValue(value, template.labelFormat),
        };
      });

    case "fraction_shade":
      return sampleUntil(template, rng, (vars) => {
        const parts = evaluate(template.parts, vars);
        const value = evaluate(template.answer, vars);
        const shaded = value * parts;
        if (!isInt(parts) || parts < 2 || parts > 12 || !isInt(shaded) || shaded < 1 || shaded > parts) return null;
        return {
          ...base(vars),
          kind: "fraction_shade",
          shape: template.shape,
          parts: Math.round(parts),
          answer: new Fraction(value).simplify(EPS).toFraction(),
        };
      });

    case "match_pairs": {
      // Each pair is its own sample of the params, so the cards differ.
      const pairs: [string, string][] = [];
      let firstVars: Vars | null = null;
      for (let attempt = 0; pairs.length < template.pairCount && attempt < MAX_ATTEMPTS; attempt++) {
        const vars = drawVars(template, rng);
        if (!meetsConstraints(template, vars)) continue;
        const left = interpolate(template.left, vars);
        const right = formatValue(evaluate(template.right, vars), template.rightFormat);
        if (pairs.some(([l, r]) => l === left || r === right)) continue;
        firstVars ??= vars;
        pairs.push([left, right]);
      }
      if (pairs.length < template.pairCount || !firstVars) {
        throw new Error(`Template "${template.id}": couldn't find ${template.pairCount} distinct pairs`);
      }
      return {
        ...base(firstVars),
        kind: "match_pairs",
        left: pairs.map(([l]) => l),
        right: shuffleAway(rng, pairs.map(([, r]) => r)),
        answer: JSON.stringify(pairs),
      };
    }

    case "true_false":
      return sampleUntil(template, rng, (vars) => ({
        ...base(vars),
        kind: "true_false",
        answer: evaluate(template.answer, vars) ? "true" : "false",
      }));
  }
}

/**
 * Build a lesson's questions: spread evenly across its templates, in shuffled order,
 * with no repeated questions.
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

  const key = (q: Question) => `${q.prompt}::${q.answer}`;
  const seen = new Set<string>();
  const questions: Question[] = [];
  for (const template of order) {
    let q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1));
    for (let retry = 0; seen.has(key(q)) && retry < 20; retry++) {
      q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1));
    }
    seen.add(key(q));
    questions.push(q);
  }
  return questions;
}
