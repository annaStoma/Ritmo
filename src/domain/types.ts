/** День в местном времени, YYYY-MM-DD. Такие строки можно сравнивать через < и >. */
export type ISODate = string;

export interface Period {
  id: string;
  name: string;
  start: ISODate;
  end: ISODate;
}

export type GoalColor = 'orange' | 'green' | 'blue' | 'purple';

interface GoalBase {
  id: string;
  periodId: string;
  name: string;
  title: string;
  description?: string;
  color: GoalColor;
  start: ISODate;
  end: ISODate;
}

export interface ScheduleRule {
  id: string;
  /** override заменяет base на свой срок */
  type: 'base' | 'override';
  name: string;
  /** 1 = понедельник, 7 = воскресенье */
  weekdays: number[];
  /** HH:mm */
  time: string;
  durationMin: number;
  from: ISODate;
  to: ISODate;
}

export interface ScheduleGoal extends GoalBase {
  kind: 'schedule';
  activity: string;
  rules: ScheduleRule[];
  result?: { label: string; unit: string; startValue: number; targetValue: number };
  measurements: { date: ISODate; value: number }[];
}

export interface SavingsGoal extends GoalBase {
  kind: 'savings';
  currency: string;
  targetAmount: number;
  monthlyAmount: number;
  /** Если такого дня в месяце нет, берётся последний */
  dayOfMonth: number;
}

export type Goal = ScheduleGoal | SavingsGoal;

export type Quality = 'bad' | 'medium' | 'good';

export type EntryStatus = 'done' | 'missed' | 'moved' | 'excused';

export interface DayEntry {
  id: string;
  goalId: string;
  date: ISODate;
  status: EntryStatus;
  /** Для done у целей по расписанию */
  quality?: Quality;
  minutes?: number;
  /** Для накоплений */
  amount?: number;
  movedTo?: { date: ISODate; time: string };
  comment?: string;
}

export interface AppData {
  version: 1;
  periods: Period[];
  goals: Goal[];
  entries: DayEntry[];
}

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
