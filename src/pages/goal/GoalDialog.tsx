import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { Field, TextAreaField } from '../../components/Field';
import { OptionGroup } from '../../components/OptionGroup';
import { plural } from '../../components/plural';
import { removeGoal, saveGoal } from '../../domain/goals';
import type { Goal, GoalColor, ISODate, Period } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './GoalDialog.module.scss';
import {
  createGoalForm,
  editGoalForm,
  parseGoalForm,
  type GoalForm,
  type GoalFormErrors,
} from './goalForm';

const KINDS: { value: Goal['kind']; label: string }[] = [
  { value: 'schedule', label: 'По расписанию' },
  { value: 'savings', label: 'Накопить сумму' },
];

const COLORS: { value: GoalColor; label: string }[] = [
  { value: 'orange', label: 'Оранжевый' },
  { value: 'green', label: 'Зелёный' },
  { value: 'blue', label: 'Синий' },
  { value: 'purple', label: 'Фиолетовый' },
];

const COLOR_OPTIONS = COLORS.map(({ value, label }) => ({
  value,
  label: (
    <>
      <span className={styles.swatch} style={{ background: `var(--goal-${value}-strong)` }} />
      {label}
    </>
  ),
}));

interface GoalDialogProps {
  period: Period;
  /** Нет, если цель новая */
  goal?: Goal;
  today: ISODate;
  onClose: () => void;
  onCreated?: (goal: Goal) => void;
  onDeleted?: () => void;
}

export function GoalDialog({ period, goal, today, onClose, onCreated, onDeleted }: GoalDialogProps) {
  const { goals, entries } = useAppStore((state) => state.data);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState<GoalForm>(() => {
    if (goal) return editGoalForm(goal);
    const siblings = goals.filter((item) => item.periodId === period.id);
    return createGoalForm(
      period,
      siblings.map((item) => item.color),
    );
  });
  const [errors, setErrors] = useState<GoalFormErrors>({});
  const [isDeleting, setIsDeleting] = useState(false);

  const entryCount = goal ? entries.filter((entry) => entry.goalId === goal.id).length : 0;
  const isDayLocked = goal?.kind === 'savings' && entryCount > 0;

  const change = (patch: Partial<GoalForm>) => {
    setForm({ ...form, ...patch });
    // Ошибка поля исчезает, как только его начали исправлять
    const rest = { ...errors };
    for (const key of Object.keys(patch) as (keyof GoalForm)[]) delete rest[key];
    setErrors(rest);
  };

  const bind = (key: keyof GoalForm) => ({
    value: form[key],
    error: errors[key],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change({ [key]: event.target.value }),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseGoalForm(form, {
      id: goal?.id ?? createId(),
      newRuleId: createId(),
      periodId: period.id,
      period,
      goal,
      entries,
      today,
    });
    if (result.errors) {
      setErrors(result.errors);
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    update((data) => saveGoal(data, result.goal));
    onClose();
    if (!goal) onCreated?.(result.goal);
  };

  if (goal && isDeleting) {
    return (
      <ConfirmDialog
        title={`Удалить цель «${goal.name}»?`}
        confirmLabel="Удалить"
        onConfirm={() => {
          update((data) => removeGoal(data, goal.id));
          onDeleted?.();
        }}
        onClose={() => setIsDeleting(false)}
      >
        <p>
          {entryCount > 0 &&
            `Вместе с ней удалится всё, что вы отметили: ${plural(entryCount, 'отметка', 'отметки', 'отметок')}. `}
          Отменить удаление нельзя.
        </p>
      </ConfirmDialog>
    );
  }

  return (
    <Dialog
      title={goal ? 'Изменить цель' : 'Новая цель'}
      size="wide"
      onClose={onClose}
      footer={
        <>
          {goal && (
            <div className={styles.delete}>
              <Button variant="quiet" onClick={() => setIsDeleting(true)}>
                Удалить
              </Button>
            </div>
          )}
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            {goal ? 'Сохранить' : 'Создать цель'}
          </Button>
        </>
      }
    >
      <form ref={formRef} id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
        {!goal && (
          <OptionGroup
            label="Тип"
            options={KINDS}
            value={form.kind}
            onChange={(kind) => change({ kind })}
          />
        )}
        <div className={styles.names}>
          <Field label="Короткое название" placeholder="Тело" {...bind('name')} />
          <Field
            label="Полная формулировка"
            placeholder="Похудеть и подкачаться"
            {...bind('title')}
          />
        </div>
        <TextAreaField label="Описание" hint="Необязательно" {...bind('description')} />
        <div className={styles.pair}>
          <Field label="Начало" type="date" min={period.start} max={period.end} {...bind('start')} />
          <Field label="Конец" type="date" min={period.start} max={period.end} {...bind('end')} />
        </div>
        <OptionGroup
          label="Цвет"
          options={COLOR_OPTIONS}
          value={form.color}
          onChange={(color) => change({ color })}
        />

        {form.kind === 'schedule' ? (
          <>
            <Field label="Занятие" placeholder="Силовая и кардио" {...bind('activity')} />
            <fieldset className={styles.result}>
              <legend>
                Результат <span>(необязательно)</span>
              </legend>
              <div className={styles.four}>
                <Field label="Что измеряем" placeholder="Вес" {...bind('resultLabel')} />
                <Field label="Единица" placeholder="кг" {...bind('resultUnit')} />
                <Field label="Старт" inputMode="decimal" {...bind('resultStart')} />
                <Field label="Цель" inputMode="decimal" {...bind('resultTarget')} />
              </div>
            </fieldset>
          </>
        ) : (
          <div className={styles.four}>
            <Field label="Сумма цели" inputMode="decimal" {...bind('targetAmount')} />
            <Field label="Валюта" {...bind('currency')} />
            <Field label="Взнос в месяц" inputMode="decimal" {...bind('monthlyAmount')} />
            <Field
              label="День месяца"
              inputMode="numeric"
              disabled={isDayLocked}
              hint={
                isDayLocked
                  ? 'После первой отметки не меняется'
                  : 'Если такого дня нет, взнос будет в последний'
              }
              {...bind('dayOfMonth')}
            />
          </div>
        )}
      </form>
    </Dialog>
  );
}
