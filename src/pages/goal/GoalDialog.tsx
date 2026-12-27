import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { Field, SelectField, TextAreaField } from '../../components/Field';
import { NameField } from '../../components/NameField';
import { OptionGroup } from '../../components/OptionGroup';
import { saveGoal } from '../../domain/goals';
import type { Goal, ISODate, Period } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { DeleteGoalDialog } from './DeleteGoalDialog';
import styles from './GoalDialog.module.scss';
import {
  COLORS,
  createGoalForm,
  editGoalForm,
  parseGoalForm,
  type GoalForm,
  type GoalFormErrors,
} from './goalForm';
import { PRIORITY_OPTIONS } from './priorities';

const KINDS: { value: Goal['kind']; label: string }[] = [
  { value: 'schedule', label: 'По расписанию' },
  { value: 'savings', label: 'Накопить сумму' },
];

const CURRENCIES = [
  ['€', 'Евро'],
  ['$', 'Доллар'],
  ['£', 'Фунт'],
  ['₴', 'Гривна'],
  ['₽', 'Рубль'],
  ['zł', 'Злотый'],
  ['CHF', 'Франк'],
  ['Kč', 'Крона'],
  ['₺', 'Лира'],
  ['₾', 'Лари'],
  ['₸', 'Тенге'],
  ['¥', 'Юань'],
].map(([value = '', name]) => ({ value, label: `${value} ${name}` }));

/** Раньше валюту вводили текстом: если такой нет в списке, она остаётся в нём отдельной строкой. */
const getCurrencies = (current: string) =>
  CURRENCIES.some(({ value }) => value === current)
    ? CURRENCIES
    : [{ value: current, label: current }, ...CURRENCIES];

const PLACEHOLDERS: Record<Goal['kind'], { name: string; description: string }> = {
  schedule: { name: 'Тело', description: 'Похудеть и подкачаться' },
  savings: { name: 'Отпуск', description: 'Накопить на поездку к морю' },
};

const COLOR_OPTIONS = COLORS.map(({ value, label }) => ({
  value,
  label: (
    <span className={styles.color}>
      <span className={styles.swatch} style={{ background: `var(--goal-${value}-strong)` }} />
      {label}
    </span>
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
    return createGoalForm(siblings.map((item) => item.color));
  });
  const [errors, setErrors] = useState<GoalFormErrors>({});
  const [isDeleting, setIsDeleting] = useState(false);

  const isDayChanged = goal?.kind === 'savings' && form.dayOfMonth !== String(goal.dayOfMonth);

  const change = (patch: Partial<GoalForm>) => {
    setForm({ ...form, ...patch });
    // Ошибка поля исчезает, как только его начали исправлять
    const rest = { ...errors };
    for (const key of Object.keys(patch) as (keyof GoalForm)[]) delete rest[key];
    setErrors(rest);
  };

  const bind = (key: Exclude<keyof GoalForm, 'priority'>) => ({
    value: form[key],
    error: errors[key],
    onChange: (value: string) => change({ [key]: value }),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseGoalForm(form, {
      id: goal?.id ?? createId(),
      period,
      goal,
      entries,
      today,
      createId,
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
      <DeleteGoalDialog goal={goal} onClose={() => setIsDeleting(false)} onDeleted={onDeleted} />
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
              <Button variant="quietDanger" onClick={() => setIsDeleting(true)}>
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
            isSegmented
            label="Тип"
            options={KINDS}
            value={form.kind}
            onChange={(kind) => change({ kind })}
          />
        )}
        <NameField isRequired placeholder={PLACEHOLDERS[form.kind].name} {...bind('name')} />
        <TextAreaField
          label="Описание"
          placeholder={PLACEHOLDERS[form.kind].description}
          {...bind('description')}
        />
        <OptionGroup
          label="Цвет"
          options={COLOR_OPTIONS}
          value={form.color}
          onChange={(color) => change({ color })}
        />
        <OptionGroup
          label="Важность"
          options={PRIORITY_OPTIONS}
          value={form.priority}
          onChange={(priority) => change({ priority })}
        />

        {form.kind === 'savings' && (
          <div className={styles.four}>
            <Field label="Сумма цели" isRequired inputMode="decimal" {...bind('targetAmount')} />
            <SelectField
              label="Валюта"
              isRequired
              options={getCurrencies(form.currency)}
              {...bind('currency')}
            />
            <Field label="Взнос в месяц" isRequired inputMode="decimal" {...bind('monthlyAmount')} />
            <Field
              label="День месяца"
              isRequired
              inputMode="numeric"
              hint={
                isDayChanged
                  ? 'Прошедшие месяцы и месяцы с отметками не изменятся'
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
