import Fraction from "fraction.js";
import { evaluate, formatValue, interpolate, type Vars } from "./expr";
import { createRng, pick, randInt, shuffle, type Rng } from "./rng";
import type { Lesson, NumberFormat, Question, Template } from "./types";

const MAX_ATTEMPTS = 300;
const CHOICE_COUNT = 4;
const MAX_NUMBER_LINE_TICKS = 24;
const EPS = 1e-9;

/** How hard a lean of ±1 pulls draws toward the ends of each range (1 = no pull). */
const LEAN_STRENGTH = 2;

/**
 * Skew a uniform draw in [0, 1): lean < 0 pulls it toward 0 (small numbers), lean > 0 toward 1
 * (big numbers). At lean ±1 the average draw moves from the middle to roughly a quarter or
 * three-quarters of the range. lean 0 returns u untouched, so seeds stay reproducible.
 */
export function skew(u: number, lean: number): number {
  if (lean === 0) return u;
  const k = 1 + LEAN_STRENGTH * Math.abs(lean);
  return lean > 0 ? Math.pow(u, 1 / k) : 1 - Math.pow(1 - u, 1 / k);
}

/**
 * Draw param values and compute the derived ones. Does not check constraints.
 * Adaptive difficulty works here: in every template, bigger params mean harder numbers
 * (bigger sums, larger denominators, longer number lines), so lean shifts where they're drawn.
 */
function drawVars(template: Template, rng: Rng, lean: number): Vars {
  const vars: Vars = {};
  for (const [name, spec] of Object.entries(template.params)) {
    if (lean === 0) {
      vars[name] = "int" in spec ? randInt(rng, spec.int[0], spec.int[1]) : pick(rng, spec.oneOf);
    } else if ("int" in spec) {
      const [lo, hi] = spec.int;
      vars[name] = lo + Math.floor(skew(rng(), lean) * (hi - lo + 1));
    } else {
      const sorted = [...spec.oneOf].sort((a, b) => a - b);
      vars[name] = sorted[Math.floor(skew(rng(), lean) * sorted.length)];
    }
  }
  for (const [name, expr] of Object.entries(template.derive)) vars[name] = evaluate(expr, vars);
  return vars;
}

const meetsConstraints = (template: Template, vars: Vars) => template.constraints.every((c) => evaluate(c, vars));

/**
 * Keep drawing until the constraints hold AND build() accepts the result (returns non-null).
 * build() is where each question kind rejects samples it can't use, e.g. duplicate list items.
 */
function sampleUntil<T>(template: Template, rng: Rng, lean: number, build: (vars: Vars) => T | null): T {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const vars = drawVars(template, rng, lean);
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

/** Round a lean so it's stored and replayed exactly (mistakes review regenerates by seed + lean). */
export const roundLean = (lean: number) => Math.round(Math.max(-1, Math.min(1, lean)) * 100) / 100 || 0;

/** Same template + seed + lean always gives the same question. */
export function questionId(templateId: string, seed: number, lean = 0): string {
  return lean === 0 ? `${templateId}#${seed}` : `${templateId}#${seed}~${lean}`;
}

export function generateQuestion(template: Template, seed: number, leanIn = 0): Question {
  const lean = roundLean(leanIn);
  const rng = createRng(seed);
  const base = (vars: Vars) => ({
    id: questionId(template.id, seed, lean),
    templateId: template.id,
    skillId: template.skill,
    seed,
    lean,
    difficulty: template.difficulty,
    prompt: interpolate(template.prompt, vars),
    explain: interpolate(template.explain, vars),
  });

  switch (template.type) {
    case "multiple_choice":
      return sampleUntil(template, rng, lean, (vars) => {
        const value = evaluate(template.answer, vars);
        const choices = buildChoices(template.distractors.map((d) => evaluate(d, vars)), value, template.answerFormat, rng);
        if (choices.length < CHOICE_COUNT) return null;
        return { ...base(vars), kind: "multiple_choice", answer: formatValue(value, template.answerFormat), choices };
      });

    case "numeric":
      return sampleUntil(template, rng, lean, (vars) => ({
        ...base(vars),
        kind: "numeric",
        answer: formatValue(evaluate(template.answer, vars), template.answerFormat),
      }));

    case "fill_blank":
      return sampleUntil(template, rng, lean, (vars) => {
        const b = base(vars);
        const [before, after] = b.prompt.split("__");
        return { ...b, kind: "fill_blank", before, after, answer: formatValue(evaluate(template.answer, vars), template.answerFormat) };
      });

    case "drag_order":
      return sampleUntil(template, rng, lean, (vars) => {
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
      return sampleUntil(template, rng, lean, (vars) => {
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
      return sampleUntil(template, rng, lean, (vars) => {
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
        const vars = drawVars(template, rng, lean);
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
      return sampleUntil(template, rng, lean, (vars) => ({
        ...base(vars),
        kind: "true_false",
        answer: evaluate(template.answer, vars) ? "true" : "false",
      }));
  }
}

/**
 * Order the templates for a lesson of `count` questions. Every template appears at least once
 * (when there's room), the rest are spread evenly. With a lean, the extra slots favour easier
 * (lean < 0) or harder (lean > 0) templates by their content difficulty.
 */
export function templateMix(pool: Template[], count: number, rng: Rng, lean = 0): Template[] {
  if (pool.length === 0) throw new Error("templateMix needs at least one template");
  const order: Template[] = [];
  if (lean === 0) {
    while (order.length < count) order.push(...shuffle(rng, pool));
    order.length = count;
    return order;
  }
  const mean = pool.reduce((n, t) => n + t.difficulty, 0) / pool.length;
  const weights = pool.map((t) => Math.exp(lean * (t.difficulty - mean) * 1.2));
  const total = weights.reduce((a, b) => a + b, 0);
  order.push(...shuffle(rng, pool).slice(0, count));
  while (order.length < count) {
    let r = rng() * total;
    let i = 0;
    while (i < pool.length - 1 && (r -= weights[i]) >= 0) i++;
    order.push(pool[i]);
  }
  return shuffle(rng, order);
}

/**
 * Generate questions for the given template order with no repeats. Every question is
 * reproducible from its template id, seed and lean.
 */
export function generateQuestions(order: Template[], rng: Rng, lean = 0): Question[] {
  const key = (q: Question) => `${q.prompt}::${q.answer}`;
  const seen = new Set<string>();
  const questions: Question[] = [];
  for (const template of order) {
    let q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1), lean);
    for (let retry = 0; seen.has(key(q)) && retry < 20; retry++) {
      q = generateQuestion(template, randInt(rng, 0, 2 ** 31 - 1), lean);
    }
    seen.add(key(q));
    questions.push(q);
  }
  return questions;
}

export function resolveTemplates(ids: string[], templates: Map<string, Template>, owner: string): Template[] {
  return ids.map((id) => {
    const t = templates.get(id);
    if (!t) throw new Error(`${owner} references unknown template "${id}"`);
    return t;
  });
}

/**
 * Build a path lesson's questions: spread across its templates, in shuffled order, no repeats.
 * lean (-1..1) adapts the lesson to the learner; 0 gives the content exactly as written.
 */
export function buildLesson(lesson: Lesson, templates: Map<string, Template>, seed: number, lean = 0): Question[] {
  const rng = createRng(seed);
  const pool = resolveTemplates(lesson.templates, templates, `Lesson "${lesson.id}"`);
  return generateQuestions(templateMix(pool, lesson.questionCount, rng, roundLean(lean)), rng, roundLean(lean));
}
