import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { Field, TextAreaField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { OptionGroup } from '../../components/OptionGroup';
import { plural } from '../../components/plural';
import { getGoalDays, type Day } from '../../domain/days';
import { removeEntry, saveEntry } from '../../domain/entries';
import { QUALITY_WEIGHTS } from '../../domain/metrics';
import { isMoveLocked } from '../../domain/moves';
import type { EntryStatus, Goal, ISODate, Quality } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { normalizeTime } from '../goal/scheduleText';
import styles from './DayDialog.module.scss';
import {
  createDayForm,
  getStatusOptions,
  parseDayForm,
  type DayForm,
  type DayFormErrors,
} from './dayForm';
import { GoalMark } from './GoalMark';

const STATUS_LABELS: Record<EntryStatus, string> = {
  done: 'Выполнено',
  missed: 'Пропущено',
  moved: 'Перенести',
  excused: 'Не учитывать',
};

const QUALITIES: { value: Quality; name: string }[] = [
  { value: 'bad', name: 'Плохо' },
  { value: 'medium', name: 'Средне' },
  { value: 'good', name: 'Хорошо' },
];

const QUALITY_OPTIONS = QUALITIES.map(({ value, name }) => ({
  value,
  label: (
    <span>
      {name} <span className={styles.weight}>{formatPercent(QUALITY_WEIGHTS[value])}</span>
    </span>
  ),
}));

/** «Силовая и кардио, 19:00, 60 минут, перенесено с 29 марта» */
function describeSession(goal: Goal, { planned }: Day): string {
  const parts =
    goal.kind === 'savings'
      ? [`Взнос ${formatMoney(goal.monthlyAmount, goal.currency)}`]
      : [goal.activity];
  if (planned?.time) {
    parts.push(planned.time, plural(planned.minutes, 'минута', 'минуты', 'минут'));
  }
  if (planned?.movedFrom) parts.push(`перенесено с ${formatDate(planned.movedFrom, 'd MMMM')}`);
  return parts.join(', ');
}

const UNPLANNED_TEXT: Record<Goal['kind'], string> = {
  schedule:
    'По плану в этот день занятия нет. Минуты добавятся ко времени, но не изменят регулярность, прогресс и прогноз.',
  savings: 'По плану в этот день взноса нет. Сумма добавится к накоплениям.',
};

interface DayDialogProps {
  goal: Goal;
  date: ISODate;
  today: ISODate;
  onClose: () => void;
}

export function DayDialog({ goal, date, today, onClose }: DayDialogProps) {
  const entries = useAppStore((state) => state.data.entries);
  const day = getGoalDays(goal, entries, today).find((item) => item.date === date);
  if (!day) return null;

  const { entry } = day;
  const title = formatDate(date, 'EEEE, d MMMM');
  const info = (
    <div className={styles.info}>
      <p>{describeSession(goal, day)}</p>
      <GoalMark goal={goal} />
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
  const entries = useAppStore((state) => state.data.entries);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(() => createDayForm(goal, day, today));
  const [errors, setErrors] = useState<DayFormErrors>({});

  const { entry } = day;
  const statuses = getStatusOptions(day, today);
  const isUnplanned = !day.planned && form.status === 'done' && entry?.status !== 'moved';

  const change = (patch: Partial<DayForm>) => {
    setForm({ ...form, ...patch });
    // Ошибка поля исчезает, как только его начали исправлять
    const rest = { ...errors };
    for (const key of Object.keys(patch) as (keyof DayForm)[]) delete rest[key];
    setErrors(rest);
  };

  const bind = (key: 'minutes' | 'amount' | 'moveDate' | 'moveTime' | 'comment') => ({
    value: form[key],
    error: errors[key],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change({ [key]: event.target.value }),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseDayForm(form, {
      goal,
      date: day.date,
      entries,
      id: entry?.id ?? createId(),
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
    update((data) => saveEntry(data, result.entry));
    onClose();
  };

  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          {entry && (
            <div className={styles.delete}>
              <Button
                variant="quiet"
                onClick={() => {
                  update((data) => removeEntry(data, entry.id));
                  onClose();
                }}
              >
                Удалить отметку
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
        {statuses.length > 1 && (
          <OptionGroup
            label="Как прошло"
            options={statuses.map((value) => ({ value, label: STATUS_LABELS[value] }))}
            value={form.status}
            onChange={(status) => change({ status })}
          />
        )}
        {isUnplanned && <p className={styles.note}>{UNPLANNED_TEXT[goal.kind]}</p>}

        {form.status === 'done' && goal.kind === 'schedule' && (
          <>
            <OptionGroup
              label="Оценка"
              options={QUALITY_OPTIONS}
              value={form.quality}
              error={errors.quality}
              onChange={(quality) => change({ quality })}
            />
            <Field label="Минуты" inputMode="numeric" autoComplete="off" {...bind('minutes')} />
          </>
        )}
        {form.status === 'done' && goal.kind === 'savings' && (
          <Field
            label={`Сумма взноса, ${goal.currency}`}
            inputMode="decimal"
            autoComplete="off"
            {...bind('amount')}
          />
        )}
        {form.status === 'moved' && (
          <div className={goal.kind === 'schedule' ? styles.pair : undefined}>
            <Field
              label="Новая дата"
              type="date"
              min={goal.start}
              max={goal.end}
              {...bind('moveDate')}
            />
            {goal.kind === 'schedule' && (
              <Field
                label="Время"
                inputMode="numeric"
                autoComplete="off"
                placeholder="19:00"
                {...bind('moveTime')}
                onBlur={() => setForm({ ...form, moveTime: normalizeTime(form.moveTime) })}
              />
            )}
          </div>
        )}
        <TextAreaField label="Комментарий" hint="Необязательно" {...bind('comment')} />
      </form>
    </Dialog>
  );
}
