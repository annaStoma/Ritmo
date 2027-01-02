import { expect, it } from 'vitest';
import { getGoalDays } from '../../domain/days';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal } from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { getGoalSummary } from './summaryText';

// Понедельники с 4 января по 29 марта, всего 13
const goal = makeScheduleGoal({ end: '2027-03-31', rules: [makeRule({ weekdays: [1] })] });
const summarize = (item: Goal, entries: DayEntry[], today: string) => {
  const summary = getGoalSummary(item, getGoalDays(item, entries, today), today);
  return summary && [summary.title, ...summary.lines].join(' ').replaceAll('\u00a0', ' ');
};

it('без расписания итога нет, а до первого занятия всё впереди', () => {
  expect(summarize({ ...goal, rules: [] }, [], '2027-01-02')).toBeNull();
  expect(summarize(goal, [], '2027-01-02')).toBe(
    'Всё впереди Прошло 1 из 90 дней. В плане 13 занятий.',
  );
});

it('по первым занятиям о темпе не судит', () => {
  expect(summarize(goal, [makeEntry('2027-01-04', { quality: 'good' })], '2027-01-05')).toBe(
    'Начало положено Прошло 4 из 90 дней. Сделано 1 из 1 прошедших занятий: хорошо и отлично 1. Впереди ещё 12 занятий.',
  );
});

it('считает оценки, переносы и неотмеченное', () => {
  const entries = [
    makeEntry('2027-01-04', { quality: 'good' }),
    makeEntry('2027-01-11', { quality: 'fine' }),
    makeEntry('2027-01-18', { quality: 'medium' }),
    makeMove('2027-01-25', '2027-01-26'),
    makeEntry('2027-01-26', { quality: 'bad' }),
  ];
  expect(summarize(goal, entries, '2027-02-02')).toBe(
    'Хороший темп, результат близко Прошло 32 из 90 дней. Сделано 4 из 5 прошедших занятий: хорошо и отлично 2, средне 1, плохо 1. Переносов: 1. Не отмечено: 1, пока считаем несделанными. Впереди ещё 8 занятий. В таком темпе к концу срока будет 10 из 13.',
  );
});

it('подводит итог, когда срок закончился', () => {
  expect(summarize(goal, [makeEntry('2027-01-04', { status: 'missed' })], '2027-04-05')).toBe(
    'Все занятия позади Срок закончился. Сделано 0 из 13 прошедших занятий. Не отмечено: 12, пока считаем несделанными. Итог: 0 из 13.',
  );
});

it('говорит, хватит ли взносов до конца срока', () => {
  const savings = makeSavingsGoal({ targetAmount: 1000, monthlyAmount: 100, dayOfMonth: 1 });
  const today = '2027-06-15';
  const paid = (count: number) =>
    Array.from({ length: count }, (_, index) => makeEntry(`2027-0${index + 1}-01`, { amount: 100 }));
  expect(summarize(savings, paid(5), today)).toBe(
    'Накопите в срок Прошло 165 из 365 дней. Накоплено 500 € из 1 000 €. Осталось 500 €, это 5 взносов. До конца срока в плане 6.',
  );
  expect(summarize(savings, paid(1), today)).toContain(
    'это 9 взносов. До конца срока в плане только 6. Чтобы успеть, нужно по 150 €.',
  );
  expect(summarize({ ...savings, targetAmount: 500 }, paid(5), today)).toContain('Вся сумма собрана');
});
