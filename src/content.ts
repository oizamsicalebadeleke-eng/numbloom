import { parse } from "yaml";
import { UnitSchema, type Lesson, type Skill, type Template, type Unit } from "./engine/types";

// Every YAML file in content/units is bundled and validated at load time.
const files = import.meta.glob("../content/units/*.yaml", { query: "?raw", import: "default", eager: true });

export function parseUnit(source: string, name = "unit"): Unit {
  const result = UnitSchema.safeParse(parse(source));
  if (!result.success) throw new Error(`Invalid content in ${name}: ${result.error.message}`);
  return result.data;
}

export const units: Unit[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src]) => parseUnit(src as string, path));

export const templatesById = new Map<string, Template>(units.flatMap((u) => u.templates.map((t) => [t.id, t])));

export interface PathLesson {
  lesson: Lesson;
  skill: Skill;
  unit: Unit;
  /** Position in the whole course, used for unlock order. */
  index: number;
}

/** Every lesson in course order. Lessons unlock one after another. */
export const pathLessons: PathLesson[] = units.flatMap((unit) =>
  unit.skills.flatMap((skill) => skill.lessons.map((lesson) => ({ lesson, skill, unit }))),
).map((l, index) => ({ ...l, index }));

export function findLesson(id: string): PathLesson | undefined {
  return pathLessons.find((l) => l.lesson.id === id);
}
