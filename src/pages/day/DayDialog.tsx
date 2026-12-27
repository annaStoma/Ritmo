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
import { QUALITY_WEIGHTS } from '../../domain/metrics';
import { getMissedInWeek, isMoveLocked, saveReplacement, validateMove } from '../../domain/moves';
import type { Goal, ISODate, Quality } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { formatTime } from '../goal/scheduleText';
import styles from './DayDialog.module.scss';
import {
  createDayForm,
  describeOtherPlans,
  describeReplacement,
  EXTRA,
  getMoveError,
  getStatusOptions,
  parseDayForm,
  type DayForm,
  type DayFormErrors,
} from './dayForm';
import { GoalMark } from './GoalMark';

type Mark = Quality | 'missed';

const MARK_NAMES: Record<Mark, string> = {
  missed: 'Не было',
  bad: 'Плохо',
  medium: 'Средне',
  fine: 'Хорошо',
  good: 'Отлично',
};

const MARK_TONES: Record<Mark, OptionTone> = {
  missed: 'gray',
  bad: 'red',
  medium: 'orange',
  fine: 'lime',
  good: 'green',
};

const QUALITIES: Quality[] = ['bad', 'medium', 'fine', 'good'];

const CONTRIBUTIONS: { value: 'done' | 'missed'; label: string; tone: OptionTone }[] = [
  { value: 'missed', label: 'Не было', tone: 'gray' },
  { value: 'done', label: 'Взнос сделан', tone: 'green' },
];

const PLAN_CHANGES: { value: 'moved' | 'excused'; label: string }[] = [
  { value: 'moved', label: 'Перенести' },
  { value: 'excused', label: 'Не учитывать' },
];

/** «Силовая, 19:00, перенесено с 29 марта» */
function describeSession(goal: Goal, { planned }: Day): string {
  const parts =
    goal.kind === 'savings' ? [`Взнос ${formatMoney(goal.monthlyAmount, goal.currency)}`] : [];
  if (planned?.name) parts.push(planned.name);
  if (planned?.time) parts.push(formatTime(planned.time));
  if (planned?.movedFrom) parts.push(`перенесено с ${formatDate(planned.movedFrom, 'd MMMM')}`);
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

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

  const { entry } = day;
  const title = formatDate(date, 'EEEE, d MMMM');
  const session = describeSession(goal, day);
  const info = (isGoalShown || session) && (
    <div className={styles.info}>
      {isGoalShown && <GoalMark goal={goal} isTitle />}
      {session && <p>{session}</p>}
    </div>
  );

  if (entry?.movedTo && isMoveLocked(entry, entries)) {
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
  const planChanges = PLAN_CHANGES.filter(({ value }) => statuses.includes(value));
  const marks: Mark[] = statuses.includes('missed') ? ['missed', ...QUALITIES] : QUALITIES;
  const mark = form.status === 'missed' ? 'missed' : form.status === 'done' ? form.quality : null;
  const isUnplanned = !day.planned && !isFuture && entry?.status !== 'moved';

  const missed =
    isUnplanned && goal.kind === 'schedule' ? getMissedInWeek(goal, entries, day.date, today) : [];
  const replaced = missed.find((date) => date === form.replaces);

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
    <TextAreaField label="Комментарий" hint="Необязательно" {...bind('comment')} />
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseDayForm(form, {
      goal,
      date: day.date,
      entries,
      id: entry?.id ?? createId(),
      missed,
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
            {goal.kind === 'schedule' ? (
              <OptionGroup
                label="Как прошло"
                options={marks.map((value) => ({
                  value,
                  label: MARK_NAMES[value],
                  tone: MARK_TONES[value],
                }))}
                value={mark}
                error={errors.status}
                onChange={(value) =>
                  change(value === 'missed' ? { status: value } : { status: 'done', quality: value })
                }
              />
            ) : (
              <OptionGroup
                label="Как прошло"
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
                <p className={styles.hint}>
                  {mark
                    ? `В прогресс пойдёт ${formatPercent(QUALITY_WEIGHTS[mark])}`
                    : 'Оценка влияет на прогресс цели'}
                </p>
              )
            )}
          </div>
        )}
        {missed.length > 0 && (
          <div>
            <OptionGroup
              label="По плану в этот день ничего нет. Это занятие"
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
            inputMode="decimal"
            autoComplete="off"
            {...bind('amount')}
          />
        )}
        {!isFuture && comment}

        {planChanges.length > 0 && (
          <div className={isFuture ? styles.form : styles.plan}>
            <OptionGroup
              label="Изменить план на этот день"
              options={planChanges}
              value={form.status === 'moved' || form.status === 'excused' ? form.status : null}
              error={isFuture ? errors.status : undefined}
              onChange={(status) => change({ status })}
            />
            {form.status === 'excused' && (
              <p className={styles.note}>
                {goal.kind === 'savings'
                  ? 'Взнос в этот день не ждём.'
                  : 'День не повлияет ни на прогресс, ни на прогноз.'}
              </p>
            )}
            {form.status === 'moved' && (
              <>
                <DateField
                  label="Новая дата"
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
