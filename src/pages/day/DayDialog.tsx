import { Checkbox } from '@mantine/core';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { DateField, Field, TextAreaField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { OptionGroup, type OptionTone } from '../../components/OptionGroup';
import { WhenField } from '../../components/WhenField';
import { getGoalDays, type Day } from '../../domain/days';
import { removeEntry, saveEntry } from '../../domain/entries';
import { getAverageWeight } from '../../domain/marks';
import { getMissedInWeek, isMoveLocked, saveReplacement, validateMove } from '../../domain/moves';
import type { Goal, ISODate, Mark, Quality } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { STATE_NAMES } from '../goal/dayText';
import { formatTime } from '../goal/scheduleText';
import styles from './DayDialog.module.scss';
import {
  createDayForm,
  describeOtherPlans,
  describeReplacement,
  EXTRA,
  getMoveError,
  getRatedActivities,
  getStatusOptions,
  getTaken,
  parseDayForm,
  type DayForm,
  type DayFormErrors,
} from './dayForm';
import { GoalMark } from './GoalMark';
import { PlanList } from './PlanList';

const MARK_TONES: Record<Mark, OptionTone> = {
  missed: 'gray',
  bad: 'red',
  medium: 'orange',
  fine: 'lime',
  good: 'green',
};

const QUALITIES: Quality[] = ['bad', 'medium', 'fine', 'good'];

const getMarkOptions = (marks: Mark[]) =>
  marks.map((value) => ({ value, label: STATE_NAMES[value], tone: MARK_TONES[value] }));

const CONTRIBUTIONS: { value: 'done' | 'missed'; label: string; tone: OptionTone }[] = [
  { value: 'missed', label: 'Не было', tone: 'gray' },
  { value: 'done', label: 'Взнос сделан', tone: 'green' },
];

const PLAN_CHANGES: { value: 'done' | 'moved' | 'excused'; label: string }[] = [
  { value: 'moved', label: 'Перенести' },
  { value: 'excused', label: 'Не учитывать' },
];

/** Когда часть занятий отмечена, с остальными можно ничего не делать */
const KEEP_PLAN = { value: 'done' as const, label: 'Оставить в плане' };

const UNPLANNED_TEXT: Record<Goal['kind'], string> = {
  schedule:
    'По плану в этот день ничего нет. Если отметите, день прибавится к сделанным.',
  savings: 'По плану в этот день взноса нет. Сумма добавится к накоплениям.',
};

interface DayDialogProps {
  goal: Goal;
  date: ISODate;
  today: ISODate;
  /** Там, где целей несколько. На странице цели название и так видно */
  isGoalShown?: boolean;
  onClose: () => void;
}

export function DayDialog({ goal, date, today, isGoalShown = false, onClose }: DayDialogProps) {
  const entries = useAppStore((state) => state.data.entries);
  const day = getGoalDays(goal, entries, today).find((item) => item.date === date);
  if (!day) return null;

  const { entry, planned } = day;
  const title = formatDate(date, 'EEEE, d MMMM');
  const isSavings = goal.kind === 'savings';
  // Если занятий несколько, их названия и время уже стоят у оценок
  const isPlanShown = planned && (date > today || !planned.activities);
  const info = (isGoalShown || isSavings || isPlanShown || planned?.movedFrom) && (
    <div className={styles.info}>
      {isGoalShown && <GoalMark goal={goal} isTitle />}
      {isSavings && <p>Взнос {formatMoney(goal.monthlyAmount, goal.currency)}</p>}
      {isPlanShown && <PlanList items={day.activities} />}
      {planned?.movedFrom && (
        <p className={styles.note}>Перенесено с {formatDate(planned.movedFrom, 'd MMMM')}</p>
      )}
    </div>
  );

  // Если на дне осталось неотмеченное занятие, отметить его всё равно можно
  const isOpen = day.activities.some(({ mark }) => mark === null);
  if (entry?.movedTo && !isOpen && isMoveLocked(entry, entries)) {
    return (
      <Dialog
        title={title.charAt(0).toUpperCase() + title.slice(1)}
        onClose={onClose}
        footer={<Button onClick={onClose}>Закрыть</Button>}
      >
        {info}
        <p>
          Перенесено на {formatDate(entry.movedTo.date, 'd MMMM')}, и тот день уже отмечен. Чтобы
          изменить перенос, сначала удалите отметку там.
        </p>
        {entry.comment && <p className={styles.note}>{entry.comment}</p>}
      </Dialog>
    );
  }

  return (
    <DayFormDialog
      title={title.charAt(0).toUpperCase() + title.slice(1)}
      goal={goal}
      day={day}
      today={today}
      onClose={onClose}
    >
      {info}
    </DayFormDialog>
  );
}

interface DayFormDialogProps {
  title: string;
  goal: Goal;
  day: Day;
  today: ISODate;
  onClose: () => void;
  children: ReactNode;
}

function DayFormDialog({ title, goal, day, today, onClose, children }: DayFormDialogProps) {
  const { goals, entries } = useAppStore((state) => state.data);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(() => createDayForm(goal, day, today));
  const [errors, setErrors] = useState<DayFormErrors>({});

  const { entry } = day;
  // Перенос и «Не учитывать» не удаляют, а возвращают в план
  const isDeletable = entry?.status === 'done' || entry?.status === 'missed';
  const statuses = getStatusOptions(day, today);
  const isFuture = !statuses.includes('done') && !statuses.includes('missed');
  const marks: Mark[] = statuses.includes('missed') ? ['missed', ...QUALITIES] : QUALITIES;
  const mark = form.status === 'missed' ? 'missed' : form.status === 'done' ? form.quality : null;
  // Вместо отметки можно перенести день или не учитывать его
  const isPlanChange = form.status === 'moved' || form.status === 'excused';
  const isUnplanned = !day.planned && !isFuture && entry?.status !== 'moved';

  const missed =
    isUnplanned && goal.kind === 'schedule' ? getMissedInWeek(goal, entries, day.date, today) : [];
  const replaced = missed.find((date) => date === form.replaces);

  const dayActivities = getRatedActivities(goal, entries, day, today, replaced);
  const activities = isFuture ? [] : dayActivities;
  const isRatedApart = activities.length > 0;
  const chosen: Mark[] = isRatedApart
    ? activities.flatMap(({ id }) => form.marks[id] ?? [])
    : mark
      ? [mark]
      : [];
  const { open, taken, isWholeDay } = getTaken(form, dayActivities, entry?.taken);
  // Часть занятий отмечена: перенести или не учитывать можно только остальные
  const isPartial = chosen.length > 0 && open.length > 0 && dayActivities.length > 0;
  const planChanges =
    isRatedApart && chosen.length === activities.length
      ? []
      : PLAN_CHANGES.filter(({ value }) => statuses.includes(value));

  const getMarkHint = () => {
    if (chosen.length === 0) {
      return isRatedApart
        ? 'Оценки влияют на прогресс цели. Отметить можно не все занятия сразу'
        : 'Оценка влияет на прогресс цели';
    }
    if (isPlanChange) return `Отмечено ${chosen.length} из ${activities.length}`;
    if (chosen.length < activities.length) {
      return `Отмечено ${chosen.length} из ${activities.length}. Остальное можно отметить позже`;
    }
    const share = formatPercent(getAverageWeight(chosen));
    return isRatedApart ? `В среднем за день в прогресс пойдёт ${share}` : `В прогресс пойдёт ${share}`;
  };

  const change = (patch: Partial<DayForm>) => {
    setForm({ ...form, ...patch });
    // Ошибка поля исчезает, как только его начали исправлять
    const rest = { ...errors };
    for (const key of Object.keys(patch) as (keyof DayForm)[]) delete rest[key];
    // Занят ли день, видно сразу, а не после сохранения
    if (patch.moveDate) {
      const moveError = getMoveError(goal, entries, day.date, patch.moveDate);
      if (moveError) rest.moveDate = moveError;
    }
    setErrors(rest);
  };

  const bind = (key: 'amount' | 'moveDate' | 'moveTime' | 'comment') => ({
    value: form[key],
    error: errors[key],
    onChange: (value: string) => change({ [key]: value }),
  });

  const comment = (
    <TextAreaField label="Комментарий" {...bind('comment')} />
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseDayForm(form, {
      goal,
      date: day.date,
      entries,
      id: entry?.id ?? createId(),
      missed,
      activities: dayActivities,
    });
    if (result.errors) {
      setErrors(result.errors);
      setTimeout(() => {
        const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        // У группы оценок фокус ставим на первую кнопку: сама группа его не принимает
        (invalid?.querySelector('input') ?? invalid)?.focus();
      });
      return;
    }
    update((data) =>
      replaced
        ? saveReplacement(data, goal, replaced, result.entry, createId)
        : saveEntry(data, result.entry),
    );
    onClose();
  };

  return (
    <Dialog
      title={title}
      fixedHeight="tall"
      onClose={onClose}
      footer={
        <>
          {entry && (
            <div className={styles.delete}>
              <Button
                variant={isDeletable ? 'quietDanger' : 'quiet'}
                onClick={() => {
                  update((data) => removeEntry(data, entry.id));
                  onClose();
                }}
              >
                {isDeletable ? 'Удалить отметку' : 'Вернуть в план'}
              </Button>
            </div>
          )}
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            Сохранить
          </Button>
        </>
      }
    >
      {children}
      <form ref={formRef} id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
        {isFuture ? (
          <p className={styles.note}>
            Отметить, как прошло, можно будет в этот день. Пока можно изменить план.
          </p>
        ) : (
          <div>
            {isRatedApart ? (
              <div className={styles.form}>
                {activities.map(({ id, name, time }, index) => (
                  <OptionGroup
                    key={id}
                    label={`${name ?? 'Без названия'}, ${formatTime(time)}`}
                    options={getMarkOptions(['missed', ...QUALITIES])}
                    value={form.marks[id] ?? null}
                    error={index === 0 ? errors.status : undefined}
                    onChange={(value) => {
                      const next = { ...form.marks, [id]: value };
                      // Перенос остаётся, пока есть что переносить
                      const isKept =
                        isPlanChange &&
                        getTaken({ ...form, marks: next }, activities, entry?.taken).taken.length > 0;
                      change({
                        marks: next,
                        ...(!isKept && { status: 'done', taken: null }),
                      });
                    }}
                  />
                ))}
              </div>
            ) : goal.kind === 'schedule' ? (
              <OptionGroup
                label="Как прошло"
                isRequired={!isPlanChange}
                options={getMarkOptions(marks)}
                value={mark}
                error={errors.status}
                onChange={(value) =>
                  change(value === 'missed' ? { status: value } : { status: 'done', quality: value })
                }
              />
            ) : (
              <OptionGroup
                label="Как прошло"
                isRequired={!isPlanChange}
                options={CONTRIBUTIONS.filter(({ value }) => statuses.includes(value))}
                value={form.status === 'done' || form.status === 'missed' ? form.status : null}
                error={errors.status}
                onChange={(status) => change({ status })}
              />
            )}
            {isUnplanned && missed.length === 0 ? (
              <p className={styles.hint}>{UNPLANNED_TEXT[goal.kind]}</p>
            ) : (
              goal.kind === 'schedule' &&
              !errors.status && (
                <p className={styles.hint}>{getMarkHint()}</p>
              )
            )}
          </div>
        )}
        {missed.length > 0 && (
          <div>
            <OptionGroup
              label="По плану в этот день ничего нет. Это занятие"
              isRequired
              options={[
                { value: EXTRA, label: 'Дополнительное' },
                ...missed.map((date) => ({ value: date, label: describeReplacement(date) })),
              ]}
              value={form.replaces}
              error={errors.replaces}
              onChange={(replaces) => change({ replaces })}
            />
            {form.replaces && (
              <p className={styles.hint}>
                {replaced
                  ? `${formatDate(replaced, 'd MMMM')} больше не будет пропуском`
                  : 'Прибавится к сделанным, а пропуск на этой неделе останется'}
              </p>
            )}
          </div>
        )}
        {goal.kind === 'savings' && form.status === 'done' && (
          <Field
            label={`Сумма взноса, ${goal.currency}`}
            isRequired
            inputMode="decimal"
            autoComplete="off"
            {...bind('amount')}
          />
        )}
        {!isFuture && comment}

        {planChanges.length > 0 && (
          <div className={isFuture ? styles.form : styles.plan}>
            <OptionGroup
              label={
                isPartial
                  ? `Остальное: ${open.map(({ name, time }) => name ?? formatTime(time)).join(', ')}`
                  : 'Изменить план на этот день'
              }
              isRequired={isFuture}
              options={isPartial && !isFuture ? [KEEP_PLAN, ...planChanges] : planChanges}
              value={isPlanChange || isPartial ? form.status : null}
              error={isFuture ? errors.status : undefined}
              onChange={(status) => {
                // По умолчанию у переноса время того занятия, которое переносят
                const isNewMove = status === 'moved' && !entry?.movedTo;
                const time = isNewMove ? taken[0]?.time : undefined;
                change({ status, ...(time && { moveTime: time }) });
              }}
            />
            {isPlanChange && open.length > 1 && (
              <Checkbox.Group
                label={form.status === 'moved' ? 'Что перенести' : 'Что не учитывать'}
                value={taken.map(({ id }) => id)}
                error={errors.taken}
                onChange={(ids) => {
                  const [first] = open.filter(({ id }) => ids.includes(id));
                  // Время подставляем, пока его не поменяли
                  const isDefaultTime = !entry?.movedTo && form.moveTime === taken[0]?.time;
                  change({
                    taken: ids,
                    ...(isDefaultTime && first && { moveTime: first.time }),
                  });
                }}
              >
                <div className={styles.choices}>
                  {open.map(({ id, name, time }) => (
                    <Checkbox
                      key={id}
                      value={id}
                      label={`${name ?? 'Без названия'}, ${formatTime(time)}`}
                    />
                  ))}
                </div>
                {!isWholeDay && taken.length > 0 && (
                  <p className={styles.hint}>Остальное останется в плане на этот день</p>
                )}
              </Checkbox.Group>
            )}
            {form.status === 'excused' && (
              <p className={styles.note}>
                {goal.kind === 'savings'
                  ? 'Взнос в этот день не ждём.'
                  : `${isWholeDay ? 'День' : 'Это'} не повлияет ни на прогресс, ни на прогноз.`}
              </p>
            )}
            {form.status === 'moved' && (
              <>
                <DateField
                  label="Новая дата"
                  isRequired
                  min={goal.start}
                  max={goal.end}
                  isDisabled={(date) =>
                    date === day.date || validateMove(goal, entries, day.date, date) !== null
                  }
                  hint={
                    describeOtherPlans(goals, entries, goal.id, form) ??
                    'Только свободные дни в пределах срока цели'
                  }
                  {...bind('moveDate')}
                />
                {goal.kind === 'schedule' && <WhenField {...bind('moveTime')} />}
              </>
            )}
          </div>
        )}
        {isFuture && comment}
      </form>
    </Dialog>
  );
}
