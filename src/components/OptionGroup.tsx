import { useId, type ReactNode } from 'react';
import styles from './OptionGroup.module.scss';

interface OptionGroupProps<T extends string> {
  label: string;
  options: { value: T; label: ReactNode }[];
  /** null, пока ничего не выбрано */
  value: T | null;
  error?: string;
  onChange: (value: T) => void;
}

/** Радиокнопки в виде ряда кнопок: стрелки на клавиатуре работают сами. */
export function OptionGroup<T extends string>({
  label,
  options,
  value,
  error,
  onChange,
}: OptionGroupProps<T>) {
  const name = useId();
  const errorId = `${name}-error`;
  return (
    <fieldset
      className={styles.group}
      role="radiogroup"
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
    >
      <legend>{label}</legend>
      <div className={`${styles.options} ${options.length === 3 ? styles.three : ''}`}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
