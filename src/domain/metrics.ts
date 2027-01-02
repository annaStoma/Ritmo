import { isCounted, type Day } from './days';
import { QUALITY_WEIGHTS } from './marks';
import type { Mark, SavingsGoal } from './types';

/** Считаем занятия, а не дни: в одном дне их бывает несколько. Доли от 0 до 1 без округления. */
export interface ScheduleMetrics {
  /** Прошедшие занятия, в том числе не отмеченные. Сегодняшнее входит, когда его отметили */
  counted: number;
  done: number;
  /** Занятия, которые ещё впереди, вместе с неотмеченным сегодняшним */
  ahead: number;
  /** null, если ни одно занятие ещё не прошло */
  regularity: number | null;
  /** За весь срок с учётом оценок. null, если занятий нет вообще */
  progress: number | null;
  /** null, если ни одно занятие ещё не прошло */
  forecast: number | null;
  /** Все занятия срока: по плану, кроме «Не учитывать», и сделанные сверх него */
  totalPlanned: number;
  unmarked: number;
  /** Занятия дней с отметкой «Не учитывать», прошедших и будущих */
  excused: number;
  /** Все занятия по расписанию вместе с «Не учитывать», но без сделанных сверх него */
  scheduled: number;
}

export interface SavingsMetrics {
  saved: number;
  remaining: number;
  contributionsDone: number;
  /** Сколько взносов нужно на всю сумму: сделанные и ещё столько, чтобы закрыть остаток */
  contributionsNeeded: number;
}

/** Одно занятие в подсчётах */
interface Unit {
  name?: string | undefined;
  mark: Mark | null;
  isPlanned: boolean;
  /** Ещё впереди: сегодняшнее без отметки или будущее */
  isAhead: boolean;
}

const isDone = ({ mark }: Unit) => mark !== null && mark !== 'missed';
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const countActivities = (days: Day[]) => sum(days.map((day) => day.activities.length));

const getUnits = (days: Day[]): Unit[] =>
  days.filter(isCounted).flatMap(({ activities, planned, state }) =>
    activities.map(({ name, mark }) => ({
      name,
      mark,
      isPlanned: planned !== null,
      isAhead: mark === null && state === 'planned',
    })),
  );

const getWeight = ({ mark }: Unit) => QUALITY_WEIGHTS[mark ?? 'missed'];

/**
 * Доля сделанного за весь срок. Занятие сверх плана входит в неё, только если повышает:
 * лишняя тренировка с низкой оценкой не должна опускать прогресс.
 */
function getProgress(units: Unit[]): number | null {
  const planned = units.filter((unit) => unit.isPlanned);
  const extra = units.filter((unit) => !unit.isPlanned).map(getWeight);
  let total = sum(planned.map(getWeight));
  let count = planned.length;
  for (const weight of extra.sort((a, b) => b - a)) {
    if (count > 0 && weight <= total / count) break;
    total += weight;
    count += 1;
  }
  return count > 0 ? total / count : null;
}

export function getScheduleMetrics(days: Day[]): ScheduleMetrics {
  const units = getUnits(days);
  const counted = units.filter((unit) => !unit.isAhead);
  const done = counted.filter(isDone).length;
  const ahead = units.length - counted.length;
  const regularity = counted.length ? done / counted.length : null;
  const scheduled = days.filter((day) => day.planned);
  // В остальных днях не учитывают только часть занятий
  const excusedApart = sum(
    days.map(({ planned }) => planned?.taken?.filter(({ movedTo }) => !movedTo).length ?? 0),
  );

  return {
    counted: counted.length,
    done,
    ahead,
    regularity,
    progress: getProgress(units),
    forecast: regularity === null ? null : done + regularity * ahead,
    totalPlanned: units.length,
    unmarked: counted.filter(({ mark }) => mark === null).length,
    excused: countActivities(scheduled.filter((day) => day.state === 'excused')) + excusedApart,
    scheduled: countActivities(scheduled) + excusedApart,
  };
}

export interface ActivityMetrics {
  /** Нет у занятий, которым не дали названия */
  name: string | undefined;
  done: number;
  total: number;
  progress: number;
}

/** Показатели каждого занятия цели. Пусто, если занятие одно и сравнивать нечего. */
export function getActivityMetrics(days: Day[]): ActivityMetrics[] {
  const groups = new Map<string | undefined, Unit[]>();
  for (const unit of getUnits(days)) {
    // Сделанное сверх плана без названия ни к одному занятию не относится
    if (!unit.isPlanned && !unit.name) continue;
    groups.set(unit.name, [...(groups.get(unit.name) ?? []), unit]);
  }
  if (groups.size < 2) return [];
  return [...groups].map(([name, units]) => ({
    name,
    done: units.filter(isDone).length,
    total: units.length,
    progress: getProgress(units) ?? 0,
  }));
}

export function getSavingsMetrics(goal: SavingsGoal, days: Day[]): SavingsMetrics {
  const contributions = days.filter((day) => day.entry?.status === 'done');
  const saved = sum(contributions.map((day) => day.entry?.amount ?? goal.monthlyAmount));
  const remaining = Math.max(0, goal.targetAmount - saved);
  // Округляем до миллионных, чтобы погрешность дробных сумм не добавила лишний взнос
  const left = Math.ceil(Number((remaining / goal.monthlyAmount).toFixed(6)));

  return {
    saved,
    remaining,
    contributionsDone: contributions.length,
    contributionsNeeded: contributions.length + left,
  };
}
