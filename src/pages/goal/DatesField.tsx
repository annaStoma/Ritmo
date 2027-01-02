import { Button } from '../../components/Button';
import { createId } from '../../components/createId';
import { DateField, TimeField } from '../../components/Field';
import { formatDate } from '../../components/formatDate';
import { DeleteIcon, PlusIcon } from '../../components/icons';
import type { DayEntry, Goal } from '../../domain/types';
import styles from './DatesField.module.scss';
import { STATE_NAMES } from './dayText';
import { findDateEntry, type DateRow } from './goalForm';

const STATUS_TEXT: Record<DayEntry['status'], string> = {
  done: STATE_NAMES.completed,
  missed: 'Не сделано',
  moved: STATE_NAMES.moved,
  excused: STATE_NAMES.excused,
};

function describeEntry({ status, movedTo }: DayEntry): string {
  const text = STATUS_TEXT[status];
  return movedTo ? `${text} на ${formatDate(movedTo.date, 'd MMMM')}` : text;
}

interface DatesFieldProps {
  rows: DateRow[];
  /** Нет, если задача новая */
  goal: Goal | undefined;
  entries: DayEntry[];
  error?: string | undefined;
  onChange: (rows: DateRow[]) => void;
}

/** Дни, на которые записано дело, и время каждого. Дни с отметкой только показываем. */
export function DatesField({ rows, goal, entries, error, onChange }: DatesFieldProps) {
  const change = (id: string, patch: Partial<DateRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <fieldset className={styles.dates} aria-describedby={error ? 'dates-error' : 'dates-hint'}>
      <legend>Даты</legend>
      {rows.map((row, index) => {
        // id готовой строки это её сохранённая дата
        const entry = findDateEntry(goal, entries, row.id);
        if (entry) {
          return (
            <p key={row.id} className={styles.marked}>
              <strong>{formatDate(row.date, 'd MMMM yyyy')}</strong>
              <span>{describeEntry(entry)}</span>
            </p>
          );
        }
        return (
          <div key={row.id} className={styles.row}>
            <DateField
              label={rows.length > 1 ? `Дата ${index + 1}` : 'Дата'}
              isRequired
              value={row.date}
              error={error && !row.date ? 'Выберите дату' : null}
              onChange={(date) => change(row.id, { date })}
            />
            <TimeField
              label="Время"
              value={row.time}
              error={null}
              onChange={(time) => change(row.id, { time })}
            />
            {rows.length > 1 && (
              <Button
                variant="quietDanger"
                aria-label={`Убрать дату ${index + 1}`}
                onClick={() => onChange(rows.filter(({ id }) => id !== row.id))}
              >
                <DeleteIcon />
              </Button>
            )}
          </div>
        );
      })}
      {error ? (
        <p id="dates-error" className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <p id="dates-hint" className={styles.hint}>
          Если время не указать, дело будет на весь день
        </p>
      )}
      <div>
        <Button onClick={() => onChange([...rows, { id: createId(), date: '', time: '' }])}>
          <PlusIcon />
          Ещё дата
        </Button>
      </div>
    </fieldset>
  );
}
