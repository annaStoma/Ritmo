import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { focusIfLost } from '../../components/focusIfLost';
import { formatDate } from '../../components/formatDate';
import { formatNumber, parseNumber } from '../../components/formatNumber';
import { saveGoal } from '../../domain/goals';
import { setMeasurement } from '../../domain/measurements';
import type { ISODate, ScheduleGoal } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import styles from './ResultDialog.module.scss';

interface ResultDialogProps {
  goal: ScheduleGoal;
  result: NonNullable<ScheduleGoal['result']>;
  today: ISODate;
  onClose: () => void;
}

export function ResultDialog({ goal, result, today, onClose }: ResultDialogProps) {
  const update = useAppStore((state) => state.update);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  // Удаление, как и новое значение, применяется только по кнопке «Сохранить»
  const [measurements, setMeasurements] = useState(goal.measurements);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const hasRemoved = measurements.length < goal.measurements.length;
  const isValueSkipped = hasRemoved && value.trim() === '';
  const parsed = parseNumber(value);
  const valueError = parsed === null && !isValueSkipped ? 'Введите число' : null;
  const dateError =
    isValueSkipped || (date >= '2000-01-01' && date <= today) ? null : 'Дата не позже сегодняшней';
  const sameDay = measurements.find((item) => item.date === date);
  const label = result.unit ? `${result.label}, ${result.unit}` : result.label;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (valueError || dateError) {
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const next = parsed === null ? measurements : setMeasurement(measurements, { date, value: parsed });
    update((data) => saveGoal(data, { ...goal, measurements: next }));
    onClose();
  };

  return (
    <Dialog
      title="Внести результат"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            Сохранить
          </Button>
        </>
      }
    >
      <form ref={formRef} id={formId} className={styles.form} noValidate onSubmit={handleSubmit}>
        <Field
          label={label}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          error={isSubmitted ? valueError : null}
          onChange={(event) => setValue(event.target.value)}
        />
        <Field
          label="Дата"
          type="date"
          max={today}
          value={date}
          error={isSubmitted ? dateError : null}
          hint={
            sameDay && `За этот день уже есть ${formatNumber(sameDay.value)}, новое значение его заменит`
          }
          onChange={(event) => setDate(event.target.value)}
        />
      </form>
      {measurements.length > 0 && (
        <section className={styles.history}>
          <h3>Прошлые значения</h3>
          <ul>
            {[...measurements].reverse().map((item) => (
              <li key={item.date}>
                <span>{formatDate(item.date)}</span>
                <strong>{formatNumber(item.value)}</strong>
                <Button
                  variant="quiet"
                  aria-label={`Удалить значение за ${formatDate(item.date)}`}
                  onClick={() => {
                    setMeasurements(measurements.filter((other) => other !== item));
                    focusIfLost(() => formRef.current?.querySelector('input'));
                  }}
                >
                  Удалить
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasRemoved && <p role="status">Удалённые значения исчезнут после сохранения.</p>}
    </Dialog>
  );
}
