import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { Field, TextAreaField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { OptionGroup, type OptionTone } from '../../components/OptionGroup';
import { getGoalDays, type Day } from '../../domain/days';
import { removeEntry, saveEntry } from '../../domain/entries';
import { getAverageWeight } from '../../domain/marks';
import { getMissedInWeek, isMoveLocked, saveReplacement } from '../../domain/moves';
import type { Activity } from '../../domain/plan';
import type { Goal, ISODate, Mark } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { STATE_NAMES } from '../goal/dayText';
import styles from './DayDialog.module.scss';
import { ActivityFields } from './ActivityFields';
import {
  createDayForm,
  describeReplacement,
  EXTRA,
  getItemForm,
  getMoveError,
  getRatedActivities,
  getStatusOptions,
  isItemLocked,
  parseDayForm,
  type DayForm,
  type DayFormErrors,
  type ItemForm,
} from './dayForm';
import { GoalMark } from './GoalMark';
import { ALL_MARKS, getMarkOptions, QUALITIES } from './marks';
import { MoveFields } from './MoveFields';
import { PlanList } from './PlanList';

/** У взносов и дел по датам оценок нет */
const getSimpleOptions = (goal: Goal): { value: 'done' | 'missed'; label: string; tone: OptionTone }[] => [
  { value: 'missed', label: goal.kind === 'dates' ? 'Не сделано' : 'Не было', tone: 'gray' },
  {
    value: 'done',
    label: STATE_NAMES[goal.kind === 'dates' ? 'completed' : 'contributed'],
    tone: 'green',
  },
];

const PLAN_CHANGES: { value: 'done' | 'moved' | 'excused'; label: string }[] = [
  { value: 'moved', label: 'Перенести' },
  { value: 'excused', label: 'Не учитывать' },
];

const UNPLANNED_TEXT: Record<Goal['kind'], string> = {
  schedule:
    'По плану в этот день ничего нет. Если отметите, день прибавится к сделанным.',
  dates: 'На этот день ничего не записано. Если отметите, день прибавится к сделанным.',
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
  const isRatedApart = getRatedActivities(goal, entries, day, today).length > 0;
  const isPlanShown = planned && !isRatedApart;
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

  if (!isRatedApart && entry?.movedTo && isMoveLocked(entry, entries)) {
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
  const entries = useAppStore((state) => state.data.entries);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(() =>
    createDayForm(goal, day, today, getRatedActivities(goal, entries, day, today)),
  );
  const [errors, setErrors] = useState<DayFormErrors>({});

  const { entry } = day;
  // Перенос и «Не учитывать» не удаляют, а возвращают в план
  const isDeletable = entry?.status === 'done' || entry?.status === 'missed';
  const statuses = getStatusOptions(day, today);
  const isFuture = !statuses.includes('done') && !statuses.includes('missed');
  const marks: Mark[] = statuses.includes('missed') ? ALL_MARKS : QUALITIES;
  const mark = form.status === 'missed' ? 'missed' : form.status === 'done' ? form.quality : null;
  // Вместо отметки можно перенести день или не учитывать его
  const isPlanChange = form.status === 'moved' || form.status === 'excused';
  const isUnplanned = !day.planned && !isFuture && entry?.status !== 'moved';

  const missed =
    isUnplanned && goal.kind === 'schedule' ? getMissedInWeek(goal, entries, day.date, today) : [];
  const replaced = missed.find((date) => date === form.replaces);

  const activities = getRatedActivities(goal, entries, day, today, replaced);
  const isRatedApart = activities.length > 0;
  const isLocked = ({ id }: Activity) => isItemLocked(day, entries, id);
  const choices = activities.map((activity) => getItemForm(form, activity).choice);
  const chosen: Mark[] = isRatedApart
    ? choices.flatMap((choice) => (choice && choice !== 'moved' && choice !== 'excused' ? [choice] : []))
    : mark
      ? [mark]
      : [];
  const planChanges = isRatedApart ? [] : PLAN_CHANGES.filter(({ value }) => statuses.includes(value));

  const getMarkHint = () => {
    if (chosen.length > 0) {
      const share = formatPercent(getAverageWeight(chosen));
      return chosen.length > 1 ? `В среднем за день в прогресс пойдёт ${share}` : `В прогресс пойдёт ${share}`;
    }
    return isRatedApart
      ? 'Оценки влияют на прогресс задачи. Отметить можно не все занятия сразу'
      : 'Оценка влияет на прогресс задачи';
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

  const changeItem = (activity: Activity, patch: Partial<ItemForm>) => {
    const { id } = activity;
    const item = { ...getItemForm(form, activity), ...patch };
    setForm({ ...form, items: { ...form.items, [id]: item } });
    // Занят ли день, видно сразу, а исправленные ошибки исчезают
    const moveError = patch.moveDate && getMoveError(goal, entries, day.date, patch.moveDate);
    const rest = { ...errors };
    delete rest.status;
    setErrors({ ...rest, items: { ...errors.items, [id]: moveError ? { moveDate: moveError } : {} } });
  };

  const bind = (key: 'amount' | 'comment') => ({
    value: form[key],
    error: errors[key],
    onChange: (value: string) => change({ [key]: value }),
  });

  const comment = (
    <TextAreaField label="Комментарий" {...bind('comment')} />
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // Сбросили все занятия: отметки больше нет
    if (entry && isRatedApart && choices.every((choice) => choice === null)) {
      update((data) => removeEntry(data, entry.id));
      onClose();
      return;
    }
    const result = parseDayForm(form, {
      goal,
      date: day.date,
      entries,
      id: entry?.id ?? createId(),
      missed,
      activities,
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
          {entry && !activities.some(isLocked) && (
            <div className={styles.delete}>
              <Button
                variant={isDeletable ? 'quietDanger' : 'quiet'}
                onClick={() => {
                  update((data) => removeEntry(data, entry.id));
                  onClose();
                }}
              >
                {!isDeletable ? 'Вернуть в план' : isRatedApart ? 'Удалить все отметки' : 'Удалить отметку'}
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
        {isFuture && (
          <p className={styles.note}>
            Отметить, как прошло, можно будет в этот день. Пока можно изменить план.
          </p>
        )}
        {isRatedApart && (
          <>
            {activities.map((activity, index) => {
              const item = getItemForm(form, activity);
              const itemErrors = errors.items?.[activity.id] ?? {};
              return (
                <ActivityFields
                  key={activity.id}
                  activity={activity}
                  value={item}
                  errors={index === 0 && errors.status ? { ...itemErrors, choice: errors.status } : itemErrors}
                  statuses={isUnplanned ? ['done', 'missed'] : statuses}
                  isLocked={isLocked(activity)}
                  onChange={(patch) => changeItem(activity, patch)}
                >
                  <MoveFields
                    goal={goal}
                    date={day.date}
                    value={item}
                    errors={itemErrors}
                    onChange={(patch) => changeItem(activity, patch)}
                  />
                </ActivityFields>
              );
            })}
            {!isFuture && <p className={styles.hint}>{getMarkHint()}</p>}
          </>
        )}
        {!isFuture && !isRatedApart && (
          <div>
            {goal.kind === 'schedule' ? (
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
                options={getSimpleOptions(goal).filter(({ value }) => statuses.includes(value))}
                value={form.status === 'done' || form.status === 'missed' ? form.status : null}
                error={errors.status}
                onChange={(status) => change({ status })}
              />
            )}
            {isUnplanned && missed.length === 0 ? (
              <p className={styles.hint}>{UNPLANNED_TEXT[goal.kind]}</p>
            ) : (
              goal.kind === 'schedule' &&
              !errors.status && <p className={styles.hint}>{getMarkHint()}</p>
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
        {!isFuture && !isRatedApart && comment}

        {planChanges.length > 0 && (
          <div className={isFuture ? styles.form : styles.plan}>
            <OptionGroup
              label="Изменить план на этот день"
              isRequired={isFuture}
              options={planChanges}
              value={isPlanChange ? form.status : null}
              error={isFuture ? errors.status : undefined}
              onChange={(status) => change({ status })}
            />
            {form.status === 'excused' && (
              <p className={styles.note}>
                {goal.kind === 'savings'
                  ? 'Взнос в этот день не ждём.'
                  : goal.kind === 'dates'
                    ? 'Это дело больше не нужно, и в подсчёт оно не войдёт.'
                    : 'День не повлияет ни на прогресс, ни на прогноз.'}
              </p>
            )}
            {form.status === 'moved' && (
              <MoveFields
                goal={goal}
                date={day.date}
                value={form}
                errors={{ moveDate: errors.moveDate, moveTime: errors.moveTime }}
                onChange={change}
              />
            )}
          </div>
        )}
        {isFuture && !isRatedApart && comment}
        {/* Раньше комментарий был один на все занятия дня */}
        {isRatedApart && entry?.comment && (
          <TextAreaField label="Комментарий ко всему дню" {...bind('comment')} />
        )}
      </form>
    </Dialog>
  );
}
