import { describe, expect, it } from 'vitest';
import {
  makeDatesGoal,
  makeEntry,
  makeMove,
  makeRule,
  makeSavingsGoal,
  makeScheduleGoal,
  summerRule,
} from '../domain/testing';
import type { AppData } from '../domain/types';
import { parseAppData, serializeAppData } from './appDataJson';
import { CorruptedDataError } from './DataStorage';
import { LocalStorageAdapter } from './LocalStorageAdapter';

const data: AppData = {
  version: 2,
  userName: 'Анна 🌿',
  goals: [
    makeScheduleGoal({
      rules: [makeRule(), summerRule],
    }),
    makeDatesGoal({ id: 'dates' }),
    makeSavingsGoal({
      id: 'savings',
      priority: 'asap',
      previousDays: [{ start: '2027-01-01', end: '2027-01-31', dayOfMonth: 3 }],
    }),
  ],
  entries: [
    makeEntry('2027-01-01', { quality: 'good', comment: 'Начало' }),
    makeMove('2027-04-02', '2027-04-03'),
  ],
};

function getError(raw: string): string {
  try {
    parseAppData(raw);
  } catch (error) {
    if (error instanceof CorruptedDataError && error.raw === raw) return error.message;
    throw error;
  }
  throw new Error('Ожидалась ошибка');
}

describe('JSON с данными', () => {
  it('после экспорта и импорта остаётся тем же', () => {
    expect(parseAppData(serializeAppData(data))).toEqual(data);
  });

  it('читает данные, сохранённые до упрощения целей', () => {
    const old = {
      ...data,
      goals: [
        makeScheduleGoal({
          rules: [{ ...makeRule(), ...{ name: 'Основное', durationMin: 60 } }, { ...summerRule, name: 'Лето' }],
          ...{
            activity: 'Силовая и кардио',
            result: { label: 'Вес', unit: 'кг', startValue: 72, targetValue: 64 },
            measurements: [{ date: '2027-03-28', value: 69.4 }],
          },
        }),
      ],
      entries: [makeEntry('2027-01-01', { quality: 'good', ...{ minutes: 60 } })],
    };
    const [goal] = parseAppData(JSON.stringify(old)).goals;
    const names = goal?.kind === 'schedule' ? goal.rules.map(({ name }) => name) : [];
    // «Основное» приложение подставляло само, это не название занятия
    expect(names).toEqual([undefined, 'Лето']);
  });

  it('убирает сроки, а задачи, их даты и отметки оставляет', () => {
    const goals = data.goals.filter(({ kind }) => kind !== 'dates');
    const old = {
      ...data,
      version: 1,
      periods: [{ id: 'period', name: '2027 год', start: '2027-01-01', end: '2027-12-31' }],
      goals: goals.map((goal) => ({ ...goal, periodId: 'period' })),
    };
    expect(parseAppData(JSON.stringify(old))).toEqual({ ...data, goals });
  });

  it('переносит формулировку старой цели в описание и заменяет убранные цвета', () => {
    const { goals } = parseAppData(
      JSON.stringify({
        ...data,
        goals: [
          { ...makeScheduleGoal(), title: 'Подкачаться', description: 'К лету', color: 'pink' },
          { ...makeSavingsGoal(), title: 'Подушка', color: 'yellow' },
        ],
      }),
    );
    expect(goals).toEqual([
      makeScheduleGoal({ description: 'Подкачаться\nК лету', color: 'rose' }),
      makeSavingsGoal({ color: 'orange' }),
    ]);
  });

  it('хранит свой цвет задачи, а неправильный не принимает', () => {
    const withColor = (color: string) =>
      JSON.stringify({ ...data, goals: [{ ...makeScheduleGoal(), color }] });
    expect(parseAppData(withColor('#14b8a6')).goals[0]?.color).toBe('#14b8a6');
    expect(getError(withColor('#14b'))).toBe('Неверное значение в поле goals[0].color.');
    expect(getError(withColor('red;}'))).toBe('Неверное значение в поле goals[0].color.');
  });

  it('объясняет, что это не данные Ritmo', () => {
    expect(getError('{"version":1,')).toBe('Файл не похож на JSON.');
    expect(getError('null')).toBe('Это не данные Ritmo.');
    expect(getError('[]')).toBe('Это не данные Ritmo.');
    expect(getError(JSON.stringify({ ...data, version: 3 }))).toBe(
      'Эта версия данных не поддерживается.',
    );
  });

  it.each<[string, (copy: AppData) => void]>([
    ['goals', (copy) => Reflect.deleteProperty(copy, 'goals')],
    ['goals[0].start', (copy) => Object.assign(copy.goals[0]!, { start: '2027-02-30' })],
    ['goals[0].end', (copy) => Object.assign(copy.goals[0]!, { end: '2026-01-01' })],
    ['goals[0].kind', (copy) => Object.assign(copy.goals[0]!, { kind: 'other' })],
    ['goals[0].rules[0].weekdays[1]', (copy) => Object.assign(copy.goals[0]!, { rules: [makeRule({ weekdays: [1, 8] })] })],
    ['goals[0].rules[0].time', (copy) => Object.assign(copy.goals[0]!, { rules: [makeRule({ time: '25:00' })] })],
    ['goals[2].priority', (copy) => Object.assign(copy.goals[2]!, { priority: 'urgent' })],
    [
      'goals[2].previousDays[0].dayOfMonth',
      (copy) =>
        Object.assign(copy.goals[2]!, {
          previousDays: [{ start: '2027-01-01', end: '2027-01-31', dayOfMonth: 0 }],
        }),
    ],
    ['goals[2].dayOfMonth', (copy) => Object.assign(copy.goals[2]!, { dayOfMonth: 32 })],
    ['goals[1].dates[0].date', (copy) => Object.assign(copy.goals[1]!, { dates: [{ date: '2027-02-30', time: 'allDay' }] })],
    ['entries[0].quality', (copy) => Object.assign(copy.entries[0]!, { quality: 'great' })],
    ['entries[1].movedTo', (copy) => Reflect.deleteProperty(copy.entries[1]!, 'movedTo')],
  ])('находит ошибку в %s', (path, spoil) => {
    const copy = structuredClone(data);
    spoil(copy);
    expect(getError(JSON.stringify(copy))).toBe(`Неверное значение в поле ${path}.`);
  });
});

describe('LocalStorageAdapter', () => {
  function makeStorage(initial?: string) {
    const items = new Map(initial === undefined ? [] : [['ritmo:tasks', initial]]);
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    } as Storage;
    return { items, adapter: new LocalStorageAdapter(() => storage) };
  }

  it('возвращает null, пока данных нет, и читает сохранённое', async () => {
    const { adapter } = makeStorage();
    expect(await adapter.load()).toBeNull();
    await adapter.save(data);
    expect(await adapter.load()).toEqual(data);
  });

  it('читает прежние данные и сохраняет новые отдельно, чтобы осталась копия', async () => {
    const { adapter, items } = makeStorage();
    const old = JSON.stringify({ ...data, version: 1, periods: [] });
    items.set('ritmo:data', old);
    expect(await adapter.load()).toEqual(data);
    await adapter.save({ ...data, userName: 'Аня' });
    expect(items.get('ritmo:data')).toBe(old);
    expect((await adapter.load())?.userName).toBe('Аня');
  });

  it('не трогает повреждённые данные', async () => {
    const { adapter, items } = makeStorage('{oops');
    await expect(adapter.load()).rejects.toBeInstanceOf(CorruptedDataError);
    expect(items.get('ritmo:tasks')).toBe('{oops');
  });

  it('отклоняет промис, если хранилище запрещено', async () => {
    const adapter = new LocalStorageAdapter(() => {
      throw new Error('SecurityError');
    });
    await expect(adapter.load()).rejects.toThrow('SecurityError');
    await expect(adapter.save(data)).rejects.toThrow('SecurityError');
  });
});
