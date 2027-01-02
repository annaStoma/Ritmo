import type { OptionTone } from '../../components/OptionGroup';
import type { Mark, Quality } from '../../domain/types';
import { STATE_NAMES } from '../goal/dayText';

const MARK_TONES: Record<Mark, OptionTone> = {
  missed: 'gray',
  bad: 'red',
  medium: 'orange',
  fine: 'lime',
  good: 'green',
};

export const QUALITIES: Quality[] = ['bad', 'medium', 'fine', 'good'];

export const ALL_MARKS: Mark[] = ['missed', ...QUALITIES];

export const getMarkOptions = (marks: Mark[]) =>
  marks.map((value) => ({ value, label: STATE_NAMES[value], tone: MARK_TONES[value] }));
