import { isRangeInside, shiftDate, type DateRange } from './dates';
import type { ISODate, Result, ScheduleRule } from './types';

export type RuleError =
  | 'noWeekdays'
  | 'badTime'
  | 'badDuration'
  | 'badDates'
  | 'outsideGoal'
  /** Пересекается по датам с другим правилом того же типа */
  | 'overlap'
  /** Правка изменила бы уже прошедшие дни */
  | 'changesPast'
  | 'notFound';

type RulesResult = Result<ScheduleRule[], RuleError>;

const fail = (error: RuleError): RulesResult => ({ ok: false, error });

export function validateRule(
  rule: ScheduleRule,
  others: ScheduleRule[],
  goal: DateRange,
): RuleError | null {
  if (rule.weekdays.length === 0) return 'noWeekdays';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.time)) return 'badTime';
  if (!Number.isInteger(rule.durationMin) || rule.durationMin < 1 || rule.durationMin > 24 * 60) {
    return 'badDuration';
  }
  if (!rule.from || !rule.to || rule.from > rule.to) return 'badDates';
  if (!isRangeInside({ start: rule.from, end: rule.to }, goal)) return 'outsideGoal';
  const overlaps = others.some(
    (other) =>
      other.id !== rule.id && other.type === rule.type && other.from <= rule.to && rule.from <= other.to,
  );
  return overlaps ? 'overlap' : null;
}

/**
 * С какого дня действует правка расписания. Если сегодняшнее занятие уже отмечено,
 * то с завтрашнего: иначе отметка могла бы оказаться вне плана.
 */
export function getChangeDate(today: ISODate, isTodayMarked: boolean): ISODate {
  return isTodayMarked ? shiftDate(today, 1) : today;
}

function hasSamePlan(a: ScheduleRule, b: ScheduleRule): boolean {
  return (
    a.time === b.time &&
    a.durationMin === b.durationMin &&
    [...a.weekdays].sort().join() === [...b.weekdays].sort().join()
  );
}

/**
 * Правило, которое ещё не началось, меняется на месте. Начавшееся при смене дней, времени
 * или длительности заканчивается, а с changeDate (или с более поздней даты начала из формы)
 * действует новое с id newId.
 */
export function updateRule(
  rules: ScheduleRule[],
  updated: ScheduleRule,
  goal: DateRange,
  changeDate: ISODate,
  newId: string,
): RulesResult {
  const current = rules.find((rule) => rule.id === updated.id);
  if (!current) return fail('notFound');
  const replaceWith = (...next: ScheduleRule[]) =>
    rules.flatMap((rule) => (rule.id === current.id ? next : [rule]));
  const others = rules.filter((rule) => rule.id !== current.id);
  const lastPastDay = shiftDate(changeDate, -1);

  if (current.from >= changeDate) {
    const error = validateRule(updated, others, goal);
    if (error) return fail(error);
    return updated.from < changeDate ? fail('changesPast') : { ok: true, value: replaceWith(updated) };
  }

  const datesChanged = updated.from !== current.from || updated.to !== current.to;
  const hasEnded = isEnded(current, changeDate);
  const samePlan = hasSamePlan(current, updated);

  // У закончившегося правила можно поменять только название
  if (hasEnded && (datesChanged || !samePlan)) return fail('changesPast');

  if (samePlan) {
    const error = validateRule(updated, others, goal);
    if (error) return fail(error);
    if (updated.from !== current.from) return fail('changesPast');
    if (!hasEnded && updated.to < lastPastDay) return fail('changesPast');
    return { ok: true, value: replaceWith(updated) };
  }

  const next = { ...updated, id: newId, from: updated.from > changeDate ? updated.from : changeDate };
  const error = validateRule(next, others, goal);
  if (error) return fail(error);
  // Если новое начинается позже, старое действует до него, чтобы не было пропуска
  const beforeNext = shiftDate(next.from, -1);
  const ended = { ...current, to: beforeNext < current.to ? beforeNext : current.to };
  return { ok: true, value: replaceWith(ended, next) };
}

/** Начавшееся правило не удаляется, а заканчивается накануне changeDate. */
export function removeRule(rules: ScheduleRule[], ruleId: string, changeDate: ISODate): RulesResult {
  const current = rules.find((rule) => rule.id === ruleId);
  if (!current) return fail('notFound');
  if (current.from >= changeDate) {
    return { ok: true, value: rules.filter((rule) => rule.id !== ruleId) };
  }
  if (current.to < changeDate) return fail('changesPast');
  const ended = { ...current, to: shiftDate(changeDate, -1) };
  return { ok: true, value: rules.map((rule) => (rule.id === ruleId ? ended : rule)) };
}

/** Правило уже закончилось, менять в нём нечего. */
export function isEnded(rule: ScheduleRule, changeDate: ISODate): boolean {
  return rule.to < changeDate;
}

export interface SavedRules {
  /** Правила с ошибками остаются прежними, а новые с ошибками пропускаются */
  rules: ScheduleRule[];
  /** Ошибки по id правила */
  errors: Record<string, RuleError>;
}

/**
 * Применяет правки из окна расписания. Первые правила цели могут начинаться в прошлом,
 * следующие прошлое уже не меняют. next: каким пользователь хочет видеть список.
 * Меняемые правила сравниваются уже в новом виде, поэтому двум заменам можно поменяться датами.
 */
export function saveRules(
  current: ScheduleRule[],
  next: ScheduleRule[],
  goal: DateRange,
  changeDate: ISODate,
  createId: () => string,
): SavedRules {
  const errors: Record<string, RuleError> = {};
  const nextById = new Map(next.map((rule) => [rule.id, rule]));
  const currentIds = new Set(current.map((rule) => rule.id));

  const isUnchanged = (rule: ScheduleRule) => {
    const updated = nextById.get(rule.id);
    return (
      updated !== undefined &&
      hasSamePlan(rule, updated) &&
      rule.name === updated.name &&
      rule.from === updated.from &&
      rule.to === updated.to
    );
  };

  let rules = current.filter(isUnchanged);
  const apply = (id: string, result: RulesResult, fallback: ScheduleRule[]) => {
    if (!result.ok) errors[id] = result.error;
    rules = result.ok ? result.value : fallback;
  };

  for (const rule of current) {
    if (isUnchanged(rule)) continue;
    const updated = nextById.get(rule.id);
    const withRule = [...rules, rule];
    const result = updated
      ? updateRule(withRule, updated, goal, changeDate, createId())
      : removeRule(withRule, rule.id, changeDate);
    apply(rule.id, result, withRule);
  }
  for (const rule of next) {
    if (currentIds.has(rule.id)) continue;
    const isPast = current.length > 0 && rule.from < changeDate;
    const error = validateRule(rule, rules, goal) ?? (isPast ? 'changesPast' : null);
    apply(rule.id, error ? fail(error) : { ok: true, value: [...rules, rule] }, rules);
  }

  const order = { base: 0, override: 1 };
  rules.sort((a, b) => order[a.type] - order[b.type] || a.from.localeCompare(b.from));
  return { rules, errors };
}
