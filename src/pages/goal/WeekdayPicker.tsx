import { Chip } from '@mantine/core';
import { useId } from 'react';
import { WEEKDAYS } from './scheduleText';
import styles from './WeekdayPicker.module.scss';

const FULL_NAMES = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];

interface WeekdayPickerProps {
  value: number[];
  /** Дни, которые уже выбраны в другой строке расписания */
  taken: number[];
  error?: string | null;
  onChange: (weekdays: number[]) => void;
}

export function WeekdayPicker({ value, taken, error, onChange }: WeekdayPickerProps) {
  const errorId = useId();
  const free = WEEKDAYS.map((_, index) => index + 1).filter((day) => !taken.includes(day));
  const isAllChecked = free.length > 0 && free.every((day) => value.includes(day));
  return (
    <fieldset className={styles.group} aria-describedby={error ? errorId : undefined}>
      <legend>Дни недели</legend>
      <div className={styles.days}>
        {WEEKDAYS.map((label, index) => {
          const day = index + 1;
          const isChecked = value.includes(day);
          return (
            <Chip
              key={day}
              aria-label={FULL_NAMES[index]}
              aria-invalid={Boolean(error)}
              checked={isChecked}
              disabled={!isChecked && taken.includes(day)}
              classNames={{ root: styles.chip, input: styles.input, label: styles.day, iconWrapper: styles.icon }}
              onChange={() =>
                onChange(isChecked ? value.filter((item) => item !== day) : [...value, day].sort())
              }
            >
              {label}
            </Chip>
          );
        })}
      </div>
      <Chip
        className={styles.all}
        classNames={{ label: styles.allLabel }}
        checked={isAllChecked}
        disabled={free.length === 0}
        onChange={() => onChange(isAllChecked ? [] : free)}
      >
        {taken.length > 0 ? 'Все остальные дни' : 'Каждый день'}
      </Chip>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
