import type { Mark, Quality } from './types';

export const QUALITY_WEIGHTS: Record<Mark, number> = {
  good: 1,
  fine: 0.8,
  medium: 0.6,
  bad: 0.3,
  missed: 0,
};

const QUALITIES: Quality[] = ['good', 'fine', 'medium', 'bad'];

/** Средняя доля по оценкам занятий, от 0 до 1. */
export function getAverageWeight(marks: Mark[]): number {
  return marks.reduce((total, mark) => total + QUALITY_WEIGHTS[mark], 0) / marks.length;
}

/** Общая оценка дня: ближайшая к средней. «Не было», только если не сделано ни одно занятие. */
export function getOverallMark(marks: Mark[]): Mark {
  if (marks.every((mark) => mark === 'missed')) return 'missed';
  const average = getAverageWeight(marks);
  const getGap = (quality: Quality) => Math.abs(QUALITY_WEIGHTS[quality] - average);
  return QUALITIES.reduce((best, quality) => (getGap(quality) < getGap(best) ? quality : best));
}
