import styles from './ProgressBar.module.scss';

interface ProgressBarProps {
  /** От 0 до 1 */
  value: number;
  label: string;
  /** Что прочитает скринридер вместо процентов */
  valueText?: string;
  color?: string;
}

export function ProgressBar({ value, label, valueText, color = 'var(--color-primary)' }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuetext={valueText}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={styles.fill} style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}
