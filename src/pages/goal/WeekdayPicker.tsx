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
  error?: string | null;
  onChange: (weekdays: number[]) => void;
}

export function WeekdayPicker({ value, error, onChange }: WeekdayPickerProps) {
  const errorId = useId();
  return (
    <fieldset className={styles.group} aria-describedby={error ? errorId : undefined}>
      <legend>Дни недели</legend>
      <div className={styles.days}>
        {WEEKDAYS.map((label, index) => {
          const day = index + 1;
          const isChecked = value.includes(day);
          return (
            <label key={day} className={styles.day}>
              <input
                type="checkbox"
                aria-label={FULL_NAMES[index]}
                aria-invalid={Boolean(error)}
                checked={isChecked}
                onChange={() =>
                  onChange(isChecked ? value.filter((item) => item !== day) : [...value, day].sort())
                }
              />
              {label}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
