import { Chip } from '@mantine/core';
import { useId } from 'react';
import { RequiredMark } from '../../components/RequiredMark';
import { ActivityDots } from './ActivityDots';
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
      <legend>
        Дни недели
        <RequiredMark />
      </legend>
      <Chip
        className={styles.all}
        classNames={{ label: styles.allLabel }}
        checked={isAllChecked}
        onChange={() => onChange(isAllChecked ? [] : ALL_DAYS)}
      >
        Каждый день
      </Chip>
      <div className={styles.days}>
        {WEEKDAYS.map((label, index) => {
          const day = index + 1;
          const isChecked = value.includes(day);
          const otherCount = others.get(day)?.length ?? 0;
          return (
            <Chip
              key={day}
              aria-label={FULL_NAMES[index]}
              aria-invalid={Boolean(error)}
              checked={isChecked}
              classNames={{ root: styles.chip, input: styles.input, label: styles.day, iconWrapper: styles.icon }}
              onChange={() =>
                onChange(isChecked ? value.filter((item) => item !== day) : [...value, day].sort())
              }
            >
              {label}
              {otherCount > 0 && <ActivityDots marks={Array.from({ length: otherCount + (isChecked ? 1 : 0) }, () => null)} />}
            </Chip>
          );
        })}
      </div>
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
