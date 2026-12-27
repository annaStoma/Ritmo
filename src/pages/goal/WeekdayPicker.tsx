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

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

interface WeekdayPickerProps {
  value: number[];
  /** Что уже стоит в эти дни в других строках расписания */
  others: ReadonlyMap<number, string[]>;
  error?: string | null;
  onChange: (weekdays: number[]) => void;
}

export function WeekdayPicker({ value, others, error, onChange }: WeekdayPickerProps) {
  const errorId = useId();
  const isAllChecked = value.length === ALL_DAYS.length;
  const shared = value.filter((day) => others.has(day));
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
              classNames={{ root: styles.chip, input: styles.input, label: `${styles.day} ${others.has(day) ? styles.busy : ''}`, iconWrapper: styles.icon }}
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
        onChange={() => onChange(isAllChecked ? [] : ALL_DAYS)}
      >
        Каждый день
      </Chip>
      {shared.length > 0 && (
        <p className={styles.shared}>
          В один день с другими:{' '}
          {shared
            .map((day) => `${WEEKDAYS[day - 1]?.toLowerCase()} – ${others.get(day)?.join(', ')}`)
            .join('; ')}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
