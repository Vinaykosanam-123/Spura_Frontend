import type { VisualLesson } from './scene-builders';
import { LESSONS_PART_1 } from './lessons-part1';
import { LESSONS_PART_2 } from './lessons-part2';

export type { VisualLesson, VisualLessonStep, LessonMetric, StepPhase } from './scene-builders';

export const ALL_VISUAL_LESSONS: VisualLesson[] = [
  ...LESSONS_PART_1,
  ...LESSONS_PART_2,
];

export interface ChapterGroup {
  chapterNo: string;
  chapterTitle: string;
  lessons: VisualLesson[];
}

export const VISUAL_CHAPTERS: ChapterGroup[] = (() => {
  const map = new Map<string, ChapterGroup>();
  for (const lesson of ALL_VISUAL_LESSONS) {
    const existing = map.get(lesson.chapterNo);
    if (existing) {
      existing.lessons.push(lesson);
    } else {
      map.set(lesson.chapterNo, {
        chapterNo: lesson.chapterNo,
        chapterTitle: lesson.chapterTitle,
        lessons: [lesson],
      });
    }
  }
  return Array.from(map.values());
})();

export function findVisualLesson(slugOrAlias: string | null | undefined): VisualLesson | undefined {
  if (!slugOrAlias) return undefined;
  const clean = slugOrAlias.trim().toLowerCase();
  return ALL_VISUAL_LESSONS.find(
    (l) => l.slug === clean || l.legacyAliases?.includes(clean),
  );
}
