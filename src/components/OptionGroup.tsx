import { Chip, SegmentedControl } from '@mantine/core';
import { useId, type ReactNode } from 'react';
import { RequiredMark } from './RequiredMark';
import styles from './OptionGroup.module.scss';

/** Цвет варианта, когда он сам что-то говорит: от плохого к хорошему */
export type OptionTone = 'gray' | 'red' | 'orange' | 'lime' | 'green';

interface OptionGroupProps<T extends string> {
  label: string;
  options: { value: T; label: ReactNode; tone?: OptionTone }[];
  /** null, пока ничего не выбрано */
  value: T | null;
  error?: string;
  /** Красная звёздочка у подписи */
  isRequired?: boolean;
  /** Переключатель одной полосой: для двух или трёх коротких вариантов, где выбор есть всегда */
  isSegmented?: boolean;
  /** Подпись только для программ чтения с экрана */
  isLabelHidden?: boolean;
  onChange: (value: T) => void;
}

/** Выбор одного варианта. Внутри радиокнопки, поэтому стрелки на клавиатуре работают сами. */
export function OptionGroup<T extends string>({
  label,
  options,
  value,
  error,
  isRequired = false,
  isSegmented = false,
  isLabelHidden = false,
  onChange,
}: OptionGroupProps<T>) {
  const name = useId();
  const errorId = `${name}-error`;
  const scale = options.filter(({ tone }) => tone);
  const rest = options.filter(({ tone }) => !tone);
  // Оценки от плохой к хорошей стоят одной строкой, остальные варианты под ними
  const isScale = scale.length > 2;

  const renderChip = (option: (typeof options)[number]) => (
    <Chip
      key={option.value}
      type="radio"
      name={name}
      checked={option.value === value}
      classNames={{
        label: option.tone ? `${styles.chip} ${styles.toned} ${styles[option.tone]}` : styles.chip,
        iconWrapper: styles.check,
      }}
      onChange={() => onChange(option.value)}
    >
      {option.label}
    </Chip>
  );

  return (
    <fieldset
      className={styles.group}
      role="radiogroup"
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className={isLabelHidden ? styles.hidden : undefined}>
        {label}
        {isRequired && <RequiredMark />}
      </legend>
      {isSegmented && value !== null ? (
        <SegmentedControl
          fullWidth
          classNames={{ root: styles.segmented, label: styles.segment }}
          role="presentation"
          name={name}
          data={options}
          value={value}
          onChange={onChange}
        />
      ) : (
        <div className={styles.options}>
          {isScale && <div className={styles.scale}>{scale.map(renderChip)}</div>}
          {(isScale ? rest : options).map(renderChip)}
        </div>
      )}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
