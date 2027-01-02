import { formatMoney } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import type { Day } from '../../domain/days';
import { getMoves } from '../../domain/entries';
import { getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import { getTermProgress } from '../../domain/term';
import type { Goal, ISODate, Mark, SavingsGoal } from '../../domain/types';

/** Итог словами: как идут дела и из чего это видно. */
export interface GoalSummary {
  title: string;
  lines: string[];
}

/** По меньшему числу занятий темп ещё не виден */
export const MIN_FOR_PACE = 5;

const sessions = (count: number) => plural(count, 'занятие', 'занятия', 'занятий');
const contributions = (count: number) => plural(count, 'взнос', 'взноса', 'взносов');

function describeTime(goal: Goal, today: ISODate): string {
  const { phase, passed, total } = getTermProgress(goal, today);
  const days = plural(total, 'дня', 'дней', 'дней');
  if (phase === 'future') return 'Срок ещё не начался.';
  return phase === 'ended' ? 'Срок закончился.' : `Прошло ${passed} из ${days}.`;
}

function getPaceTitle(regularity: number): string {
  if (regularity >= 0.9) return 'Отличный темп, так держать';
  if (regularity >= 0.7) return 'Хороший темп, результат близко';
  if (regularity >= 0.4) return 'Получается примерно через раз, можно чаще';
  return 'Пока занятий мало, но всё можно наверстать';
}

/** «хорошо и отлично 12, средне 3, плохо 2» */
function describeMarks(days: Day[]): string {
  const marks = days.flatMap(({ activities }) => activities.map(({ mark }) => mark));
  const count = (...values: Mark[]) => marks.filter((mark) => mark && values.includes(mark)).length;
  return [
    { label: 'хорошо и отлично', value: count('fine', 'good') },
    { label: 'средне', value: count('medium') },
    { label: 'плохо', value: count('bad') },
  ]
    .filter(({ value }) => value > 0)
    .map(({ label, value }) => `${label} ${value}`)
    .join(', ');
}

function getScheduleSummary(goal: Goal, days: Day[], today: ISODate): GoalSummary | null {
  const { counted, done, ahead, regularity, forecast, totalPlanned, unmarked } =
    getScheduleMetrics(days);
  if (totalPlanned === 0) return null;
  const time = describeTime(goal, today);
  if (regularity === null || forecast === null) {
    return { title: 'Всё впереди', lines: [`${time} В плане ${sessions(totalPlanned)}.`] };
  }

  const isOver = ahead === 0;
  const isEarly = !isOver && counted < MIN_FOR_PACE;
  const earlyTitle = done > 0 ? 'Начало положено' : 'Можно начать со следующего занятия';
  const marks = describeMarks(days);
  const moves = days.flatMap(({ entry }) => (entry ? getMoves(entry) : [])).length;
  const details = [
    `${time} Сделано ${done} из ${counted} прошедших занятий${marks && `: ${marks}`}.`,
    moves > 0 && `Переносов: ${moves}.`,
    unmarked > 0 && `Не отмечено: ${unmarked}, пока считаем несделанными.`,
  ].filter(Boolean);
  const result = isOver
    ? `Итог: ${done} из ${totalPlanned}.`
    : isEarly
      ? `Впереди ещё ${sessions(ahead)}.`
      : `Впереди ещё ${sessions(ahead)}. В таком темпе к концу срока будет ${Math.round(forecast)} из ${totalPlanned}.`;
  return {
    title: isEarly ? earlyTitle : isOver ? 'Все занятия позади' : getPaceTitle(regularity),
    lines: [details.join(' '), result],
  };
}

function getSavingsSummary(goal: SavingsGoal, days: Day[], today: ISODate): GoalSummary {
  const { saved, remaining, contributionsDone, contributionsNeeded } = getSavingsMetrics(goal, days);
  const money = (value: number) => formatMoney(value, goal.currency);
  const time = describeTime(goal, today);
  const done = `${time} Накоплено ${money(saved)} из ${money(goal.targetAmount)}.`;
  if (remaining === 0) return { title: 'Вся сумма собрана', lines: [done] };

  const needed = contributionsNeeded - contributionsDone;
  const ahead = days.filter(({ state }) => state === 'planned').length;
  const left = `Осталось ${money(remaining)}, это ${contributions(needed)}.`;
  if (ahead === 0) return { title: 'Сумма пока не собрана', lines: [done, left] };
  if (needed <= ahead) {
    return { title: 'Накопите в срок', lines: [done, `${left} До конца срока в плане ${ahead}.`] };
  }
  return {
    title: 'В срок пока не хватает',
    lines: [
      done,
      `${left} До конца срока в плане только ${ahead}. Чтобы успеть, нужно по ${money(Math.ceil(remaining / ahead))}.`,
    ],
  };
}

/** null, если расписания ещё нет. Делам по датам хватает списка дат и счёта сделанного. */
export function getGoalSummary(goal: Goal, days: Day[], today: ISODate): GoalSummary | null {
  if (goal.kind === 'dates') return null;
  return goal.kind === 'savings'
    ? getSavingsSummary(goal, days, today)
    : getScheduleSummary(goal, days, today);
}
