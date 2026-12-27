import { useState } from 'react';
import { ALL_DAY } from '../domain/rules';
import { TimeField } from './Field';
import { OptionGroup } from './OptionGroup';
import styles from './WhenField.module.scss';

type Mode = 'allDay' | 'time';

const MODES: { value: Mode; label: string }[] = [
  { value: 'allDay', label: 'Весь день' },
  { value: 'time', label: 'По времени' },
];

interface WhenFieldProps {
  /** HH:mm или ALL_DAY */
  value: string;
  error?: string | null | undefined;
  onChange: (value: string) => void;
}

/** Занятие на весь день или на определённое время. */
export function WhenField({ value, error, onChange }: WhenFieldProps) {
  const isAllDay = value === ALL_DAY;
  // Чтобы время не потерялось, если переключить на весь день и обратно
  const [lastTime, setLastTime] = useState(isAllDay ? '19:00' : value);
  return (
    <div className={styles.row}>
      <OptionGroup
        isSegmented
        label="Когда"
        options={MODES}
        value={isAllDay ? 'allDay' : 'time'}
        onChange={(mode) => onChange(mode === 'allDay' ? ALL_DAY : lastTime)}
      />
      {!isAllDay && (
        <TimeField
          label="Время"
          isRequired
          value={value}
          error={error ?? null}
          onChange={(time) => {
            setLastTime(time);
            onChange(time);
          }}
        />
      )}
    </div>
  );
}
