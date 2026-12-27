import { describe, expect, it } from 'vitest';
import {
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
  version: 1,
  userName: 'Анна 🌿',
  periods: [{ id: 'period', name: '2027 год', start: '2027-01-01', end: '2027-12-31' }],
  goals: [
    makeScheduleGoal({
      rules: [makeRule(), summerRule],
    }),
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

  it('объясняет, что это не данные Ritmo', () => {
    expect(getError('{"version":1,')).toBe('Файл не похож на JSON.');
    expect(getError('null')).toBe('Это не данные Ritmo.');
    expect(getError('[]')).toBe('Это не данные Ritmo.');
    expect(getError(JSON.stringify({ ...data, version: 2 }))).toBe(
      'Эта версия данных не поддерживается.',
    );
  });

  it.each<[string, (copy: AppData) => void]>([
    ['goals', (copy) => Reflect.deleteProperty(copy, 'goals')],
    ['periods[0].start', (copy) => Object.assign(copy.periods[0]!, { start: '2027-02-30' })],
    ['periods[0].end', (copy) => Object.assign(copy.periods[0]!, { end: '2026-01-01' })],
    ['goals[0].kind', (copy) => Object.assign(copy.goals[0]!, { kind: 'other' })],
    ['goals[0].rules[0].weekdays[1]', (copy) => Object.assign(copy.goals[0]!, { rules: [makeRule({ weekdays: [1, 8] })] })],
    ['goals[0].rules[0].time', (copy) => Object.assign(copy.goals[0]!, { rules: [makeRule({ time: '25:00' })] })],
    ['goals[1].priority', (copy) => Object.assign(copy.goals[1]!, { priority: 'urgent' })],
    [
      'goals[1].previousDays[0].dayOfMonth',
      (copy) =>
        Object.assign(copy.goals[1]!, {
          previousDays: [{ start: '2027-01-01', end: '2027-01-31', dayOfMonth: 0 }],
        }),
    ],
    ['goals[1].dayOfMonth', (copy) => Object.assign(copy.goals[1]!, { dayOfMonth: 32 })],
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
    const items = new Map(initial === undefined ? [] : [['ritmo:data', initial]]);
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

  it('не трогает повреждённые данные', async () => {
    const { adapter, items } = makeStorage('{oops');
    await expect(adapter.load()).rejects.toBeInstanceOf(CorruptedDataError);
    expect(items.get('ritmo:data')).toBe('{oops');
  });

  it('отклоняет промис, если хранилище запрещено', async () => {
    const adapter = new LocalStorageAdapter(() => {
      throw new Error('SecurityError');
    });
    await expect(adapter.load()).rejects.toThrow('SecurityError');
    await expect(adapter.save(data)).rejects.toThrow('SecurityError');
  });
});
