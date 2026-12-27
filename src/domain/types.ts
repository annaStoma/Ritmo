/** День в местном времени, YYYY-MM-DD. Такие строки можно сравнивать через < и >. */
export type ISODate = string;

export interface Period {
  id: string;
  name: string;
  start: ISODate;
  end: ISODate;
}

export type GoalColor = 'rose' | 'blue' | 'orange' | 'green' | 'purple';

export type Priority = 'low' | 'medium' | 'high' | 'asap';

interface GoalBase {
  id: string;
  periodId: string;
  name: string;
  description?: string;
  color: GoalColor;
  /** Нет у целей, созданных до появления важности */
  priority?: Priority;
  /** Даты всегда те же, что у периода */
  start: ISODate;
  end: ISODate;
}

export interface ScheduleRule {
  id: string;
  /** override заменяет base на свой срок. Новых таких правил нет, они есть только в старых данных */
  type: 'base' | 'override';
  /** Что за занятие, например «Силовая» */
  name?: string | undefined;
  /** 1 = понедельник, 7 = воскресенье */
  weekdays: number[];
  /** HH:mm или ALL_DAY */
  time: string;
  from: ISODate;
  to: ISODate;
}

export interface ScheduleGoal extends GoalBase {
  kind: 'schedule';
  rules: ScheduleRule[];
}

/** Месяцы, в которых действовал прежний день взноса */
export interface PreviousDay {
  start: ISODate;
  end: ISODate;
  dayOfMonth: number;
}

export interface SavingsGoal extends GoalBase {
  kind: 'savings';
  currency: string;
  targetAmount: number;
  monthlyAmount: number;
  /** Если такого дня в месяце нет, берётся последний */
  dayOfMonth: number;
  /** Нет, если день взноса не меняли */
  previousDays?: PreviousDay[];
}

export type Goal = ScheduleGoal | SavingsGoal;

/**
 * good это «Отлично», fine это «Хорошо». Раньше good было лучшей из трёх оценок и называлось
 * «Хорошо», поэтому его значение в сохранённых данных не меняется.
 */
export type Quality = 'bad' | 'medium' | 'fine' | 'good';

export type EntryStatus = 'done' | 'missed' | 'moved' | 'excused';

export interface DayEntry {
  id: string;
  goalId: string;
  date: ISODate;
  status: EntryStatus;
  /** Для done у целей по расписанию */
  quality?: Quality;
  /** Для накоплений */
  amount?: number;
  movedTo?: { date: ISODate; time: string };
  comment?: string;
}

export interface AppData {
  version: 1;
  /** Нет, пока имя не вводили и не взяли из Google. Пустая строка, если его убрали */
  userName?: string;
  periods: Period[];
  goals: Goal[];
  entries: DayEntry[];
}

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
