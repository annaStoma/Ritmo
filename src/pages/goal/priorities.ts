import type { Priority } from '../../domain/types';

export const PRIORITY_NAMES: Record<Priority, string> = {
  low: 'Не срочно',
  medium: 'Средняя',
  high: 'Высокая',
  asap: 'ASAP',
};

/** От менее важной к более важной. */
export const PRIORITY_OPTIONS = (['low', 'medium', 'high', 'asap'] as const).map((value) => ({
  value,
  label: PRIORITY_NAMES[value],
}));
