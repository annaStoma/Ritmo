import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { Dialog } from '../../components/Dialog';
import { DateField } from '../../components/Field';
import { NameField } from '../../components/NameField';
import { OptionGroup } from '../../components/OptionGroup';
import { plural } from '../../components/plural';
import { countDays, type DateRange } from '../../domain/dates';
import { getEntriesOutside } from '../../domain/goals';
import {
  getDefaultPeriodStart,
  getPresetEnd,
  savePeriod,
  validatePeriodDates,
  type PeriodPreset,
} from '../../domain/periods';
import type { ISODate, Period } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './PeriodDialog.module.scss';
import { formatDays, suggestPeriodName } from './periodText';

const PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: 'year', label: 'Год' },
  { value: 'halfYear', label: 'Полгода' },
  { value: 'quarter', label: '3 месяца' },
  { value: 'custom', label: 'Свои даты' },
];

interface FormState extends DateRange {
  preset: PeriodPreset;
  name: string;
}

function findPreset({ start, end }: DateRange): PeriodPreset {
  const presets = ['year', 'halfYear', 'quarter'] as const;
  return presets.find((preset) => getPresetEnd(preset, start) === end) ?? 'custom';
}

function getInitialState(period: Period | undefined, today: ISODate): FormState {
  if (period) return { ...period, preset: findPreset(period) };
  const start = getDefaultPeriodStart(today);
  const range = { start, end: getPresetEnd('year', start) };
  return { ...range, preset: 'year', name: suggestPeriodName(range) };
}

interface PeriodDialogProps {
  /** Нет, если период новый */
  period?: Period;
  today: ISODate;
  onClose: () => void;
}

export function PeriodDialog({ period, today, onClose }: PeriodDialogProps) {
  const { goals, entries } = useAppStore((state) => state.data);
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const [form, setForm] = useState(() => getInitialState(period, today));
  const [isNameEdited, setIsNameEdited] = useState(period !== undefined);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const datesError = validatePeriodDates(form);
  const goalIds = new Set(goals.filter((goal) => goal.periodId === period?.id).map(({ id }) => id));
  const outsideCount = datesError ? 0 : getEntriesOutside(entries, goalIds, form).length;
  const nameError = form.name.trim() ? null : 'Введите название';

  const change = (patch: Partial<FormState>) => {
    const next = { ...form, ...patch };
    if (next.preset !== 'custom' && next.start) next.end = getPresetEnd(next.preset, next.start);
    // Название подставляем, пока его не ввели сами
    if (!isNameEdited && !validatePeriodDates(next)) next.name = suggestPeriodName(next);
    setForm(next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (datesError || nameError || outsideCount > 0) return;
    const { name, start, end } = form;
    const saved = { id: period?.id ?? createId(), name: name.trim(), start, end };
    update((data) => savePeriod(data, saved, today, createId));
    onClose();
  };

  return (
    <Dialog
      title={period ? 'Изменить срок' : 'Новый срок'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            {period ? 'Сохранить' : 'Создать срок'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
        <OptionGroup
          label="Длительность"
          options={PRESETS}
          value={form.preset}
          onChange={(preset) => change({ preset })}
        />
        <NameField
          isRequired
          value={form.name}
          error={isSubmitted ? nameError : null}
          onChange={(name) => {
            setIsNameEdited(true);
            setForm({ ...form, name });
          }}
        />
        <div className={styles.dates}>
          <DateField
            label="Начало"
            isRequired
            value={form.start}
            error={isSubmitted && datesError === 'badStart' ? 'Проверьте дату' : null}
            onChange={(start) => change({ start })}
          />
          <DateField
            label="Конец"
            isRequired
            value={form.end}
            error={
              datesError === 'endBeforeStart'
                ? 'Конец раньше начала'
                : isSubmitted && datesError === 'badEnd'
                  ? 'Проверьте дату'
                  : null
            }
            onChange={(end) => change({ end, preset: 'custom' })}
          />
        </div>
        <p className={styles.length} role="status">
          {datesError ? '' : `Длина: ${formatDays(countDays(form))}`}
        </p>
        {outsideCount > 0 && (
          <p className={styles.outside} role="alert">
            За этими датами {plural(outsideCount, 'отметка', 'отметки', 'отметок')}. Сначала удалите их
            или верните срок.
          </p>
        )}
      </form>
    </Dialog>
  );
}
