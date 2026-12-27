import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { formatDate, formatRange } from '../../components/formatDate';
import { PlusIcon } from '../../components/icons';
import { plural } from '../../components/plural';
import { shiftDate } from '../../domain/dates';
import { saveGoal } from '../../domain/goals';
import { buildPlan } from '../../domain/plan';
import { getChangeDate, isEnded, saveRules, type RuleError } from '../../domain/rules';
import type { ISODate, ScheduleGoal, ScheduleRule } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './ScheduleDialog.module.scss';
import { describeRule, formatDuration, normalizeTime } from './scheduleText';
import { WeekdayPicker } from './WeekdayPicker';

function createBaseRule(goal: ScheduleGoal): ScheduleRule {
  return {
    id: createId(),
    type: 'base',
    name: 'Основное',
    weekdays: [],
    time: '19:00',
    durationMin: 60,
    from: goal.start,
    to: goal.end,
  };
}

/** Дни и время берём из выбранного правила, а даты пользователь вводит сам. */
function createOverride(source: ScheduleRule | undefined, goal: ScheduleGoal): ScheduleRule {
  const sample = source ?? createBaseRule(goal);
  return { ...sample, id: createId(), type: 'override', name: 'Другие даты', from: '', to: '' };
}

/** У какого поля показать ошибку. */
type ErrorField = 'name' | 'weekdays' | 'time' | 'duration' | 'from' | 'to';

function getErrorText(
  error: RuleError,
  changeDate: ISODate,
): { field: ErrorField; text: string } | null {
  switch (error) {
    case 'noWeekdays':
      return { field: 'weekdays', text: 'Выберите хотя бы один день' };
    case 'badTime':
      return { field: 'time', text: 'Например, 19:00' };
    case 'badDuration':
      return { field: 'duration', text: 'От 1 до 1440' };
    case 'badDates':
      return { field: 'to', text: 'Введите обе даты, конец не раньше начала' };
    case 'outsideGoal':
      return { field: 'to', text: 'Даты выходят за срок цели' };
    case 'overlap':
      return { field: 'to', text: 'На эти даты уже есть другая замена' };
    case 'changesPast':
      return { field: 'from', text: `Не раньше ${formatDate(changeDate, 'd MMMM')}` };
    case 'notFound':
      return null;
  }
}

interface ScheduleDialogProps {
  goal: ScheduleGoal;
  today: ISODate;
  onClose: () => void;
}

export function ScheduleDialog({ goal, today, onClose }: ScheduleDialogProps) {
  const entries = useAppStore((state) => state.data.entries);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  const isTodayMarked = entries.some((entry) => entry.goalId === goal.id && entry.date === today);
  const changeDate = getChangeDate(today, isTodayMarked);
  const past = goal.rules.filter((rule) => isEnded(rule, changeDate));

  const [drafts, setDrafts] = useState<ScheduleRule[]>(() =>
    goal.rules.length === 0
      ? [createBaseRule(goal)]
      : goal.rules.filter((rule) => !isEnded(rule, changeDate)),
  );
  const [selectedId, setSelectedId] = useState(drafts[0]?.id);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const saved = saveRules(goal.rules, [...past, ...drafts], goal, changeDate, createId);
  const plan = [...buildPlan({ ...goal, rules: saved.rules }, entries).values()];
  const minutes = plan.reduce((total, item) => total + item.minutes, 0);

  const selected = drafts.find((rule) => rule.id === selectedId);
  const original = goal.rules.find((rule) => rule.id === selectedId);
  const isStarted = original !== undefined && original.from < changeDate;

  const hasError = (rule: ScheduleRule) => rule.id in saved.errors || !rule.name.trim();
  const getError = (field: ErrorField): string | null => {
    if (!selected) return null;
    if (field === 'name') return isSubmitted && !selected.name.trim() ? 'Введите название' : null;
    const code = saved.errors[selected.id];
    // Пересечение дат видно сразу, остальное после попытки сохранить
    if (!code || (!isSubmitted && code !== 'overlap')) return null;
    const error = getErrorText(code, changeDate);
    return error?.field === field ? error.text : null;
  };

  const change = (patch: Partial<ScheduleRule>) =>
    setDrafts(drafts.map((rule) => (rule.id === selectedId ? { ...rule, ...patch } : rule)));

  const addOverride = () => {
    const rule = createOverride(selected ?? goal.rules.at(-1), goal);
    setDrafts([...drafts, rule]);
    setSelectedId(rule.id);
    setIsSubmitted(false);
    setTimeout(() => formRef.current?.querySelector('input')?.focus());
  };

  const removeSelected = () => {
    const rest = drafts.filter((rule) => rule.id !== selectedId);
    setDrafts(rest);
    setSelectedId(rest[0]?.id);
    setTimeout(() => formRef.current?.querySelector('input')?.focus());
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = (selected && hasError(selected) ? selected : null) ?? drafts.find(hasError);
    if (invalid) {
      setIsSubmitted(true);
      setSelectedId(invalid.id);
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const rules = saved.rules.map((rule) => ({ ...rule, name: rule.name.trim() }));
    update((data) => saveGoal(data, { ...goal, rules }));
    onClose();
  };

  return (
    <Dialog
      title={`Расписание: ${goal.name}`}
      size="large"
      onClose={onClose}
      footer={
        <>
          <p className={styles.total} role="status">
            <span>За весь срок цели</span>{' '}
            <strong>
              {plural(plan.length, 'занятие', 'занятия', 'занятий')}, {formatDuration(minutes)}
            </strong>
          </p>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className={styles.columns}>
        <div className={styles.list}>
          {drafts.map((rule) => (
            <button
              key={rule.id}
              type="button"
              className={styles.rule}
              aria-pressed={rule.id === selectedId}
              onClick={() => setSelectedId(rule.id)}
            >
              <strong>{rule.name.trim() || 'Без названия'}</strong>
              <span className={styles.secondary}>
                {rule.from && rule.to ? formatRange({ start: rule.from, end: rule.to }) : 'Даты не выбраны'}
              </span>
              <span>{rule.weekdays.length > 0 ? describeRule(rule) : 'Дни не выбраны'}</span>
              {isSubmitted && hasError(rule) && <span className={styles.invalid}>Есть ошибка</span>}
            </button>
          ))}
          {changeDate <= goal.end && (
            <Button onClick={addOverride}>
              <PlusIcon />
              Добавить другие даты
            </Button>
          )}
          {past.length > 0 && (
            <details className={styles.past}>
              <summary>Прошлые: {past.length}</summary>
              <ul>
                {past.map((rule) => (
                  <li key={rule.id}>
                    <strong>{rule.name}</strong>
                    <span className={styles.secondary}>
                      {formatRange({ start: rule.from, end: rule.to })}
                    </span>
                    <span>{describeRule(rule)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <form
          ref={formRef}
          id={formId}
          key={selectedId}
          className={styles.form}
          noValidate
          onSubmit={handleSubmit}
        >
          {selected ? (
            <>
              <Field
                label="Название"
                value={selected.name}
                error={getError('name')}
                onChange={(event) => change({ name: event.target.value })}
              />
              <WeekdayPicker
                value={selected.weekdays}
                error={getError('weekdays')}
                onChange={(weekdays) => change({ weekdays })}
              />
              <div className={styles.pair}>
                <Field
                  label="Время"
                  inputMode="numeric"
                  placeholder="19:00"
                  value={selected.time}
                  error={getError('time')}
                  onChange={(event) => change({ time: event.target.value })}
                  onBlur={() => change({ time: normalizeTime(selected.time) })}
                />
                <Field
                  label="Длительность, мин"
                  inputMode="numeric"
                  value={selected.durationMin || ''}
                  error={getError('duration')}
                  onChange={(event) =>
                    change({ durationMin: Number(event.target.value.replace(/\D/g, '').slice(0, 4)) })
                  }
                />
              </div>
              <div className={styles.pair}>
                <Field
                  label="Действует с"
                  type="date"
                  min={goal.start}
                  max={goal.end}
                  disabled={isStarted}
                  hint={isStarted ? 'Уже началось' : undefined}
                  value={selected.from}
                  error={getError('from')}
                  onChange={(event) => change({ from: event.target.value })}
                />
                <Field
                  label="По"
                  type="date"
                  min={isStarted ? shiftDate(changeDate, -1) : goal.start}
                  max={goal.end}
                  value={selected.to}
                  error={getError('to')}
                  onChange={(event) => change({ to: event.target.value })}
                />
              </div>
              {isStarted && (
                <p className={styles.secondary}>
                  Прошедшие занятия не изменятся. Новые дни, время и длительность начнут действовать{' '}
                  {isTodayMarked ? 'завтра: сегодняшний день уже отмечен' : 'с сегодняшнего дня'}.
                </p>
              )}
              {selected.type === 'override' && (
                <div>
                  <Button onClick={removeSelected}>Удалить эти даты</Button>
                </div>
              )}
            </>
          ) : (
            <p>Расписание закончилось. Прошедшие занятия изменить нельзя.</p>
          )}
        </form>
      </div>
    </Dialog>
  );
}
