import { ALL_VISUAL_LESSONS, findVisualLesson } from './lessons';

export type VisualizerSlug = string;

export type VisualizerCategory =
  | 'All'
  | 'Arrays & Hashing'
  | 'Linear'
  | 'Trees & Tries'
  | 'Graphs & DP';

export interface VisualizerMeta {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  topic: string;
  category: Exclude<VisualizerCategory, 'All'>;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  covers: string[];
  accent: 'amber' | 'emerald' | 'orange' | 'rose' | 'teal';
}

function mapChapterToCategory(chapterNo: string): Exclude<VisualizerCategory, 'All'> {
  if (['02', '05', '09', '13', '14'].includes(chapterNo)) return 'Arrays & Hashing';
  if (['01', '03', '04'].includes(chapterNo)) return 'Linear';
  if (['06', '07'].includes(chapterNo)) return 'Trees & Tries';
  return 'Graphs & DP';
}

export const VISUALIZERS: VisualizerMeta[] = ALL_VISUAL_LESSONS.map((lesson) => ({
  slug: lesson.slug,
  title: lesson.title,
  tagline: lesson.tagline,
  description: `${lesson.tagline} (${lesson.timeComplexity} time · ${lesson.spaceComplexity} space)`,
  topic: `${lesson.chapterNo} · ${lesson.chapterTitle}`,
  category: mapChapterToCategory(lesson.chapterNo),
  level: lesson.level,
  duration: `${lesson.steps.length} steps`,
  covers: lesson.steps.map((s) => s.title),
  accent: 'amber',
}));

export function getVisualizer(slug: string): VisualizerMeta | undefined {
  const found = findVisualLesson(slug);
  if (!found) return undefined;
  return VISUALIZERS.find((v) => v.slug === found.slug);
}

export function isVisualizerSlug(slug: string): boolean {
  return Boolean(findVisualLesson(slug));
}
