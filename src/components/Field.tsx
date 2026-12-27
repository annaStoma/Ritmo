import { useId, type ComponentProps, type ReactNode } from 'react';
import styles from './Field.module.scss';

interface FieldInfo {
  label: string;
  hint?: string;
  error?: string | null;
}

interface FieldLayoutProps extends FieldInfo {
  children: (control: {
    id: string;
    className: string | undefined;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

/** Подпись, поле и под ним ошибка или подсказка. */
function FieldLayout({ label, hint, error, children }: FieldLayoutProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || hint;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({
        id,
        className: styles.input,
        'aria-invalid': Boolean(error),
        'aria-describedby': note ? noteId : undefined,
      })}
      {note && (
        <p id={noteId} className={error ? styles.error : styles.hint}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  ...props
}: FieldInfo & Omit<ComponentProps<'input'>, 'id' | 'className'>) {
  return (
    <FieldLayout label={label} hint={hint} error={error}>
      {(control) => <input {...props} {...control} />}
    </FieldLayout>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  ...props
}: FieldInfo & Omit<ComponentProps<'textarea'>, 'id' | 'className'>) {
  return (
    <FieldLayout label={label} hint={hint} error={error}>
      {(control) => <textarea rows={2} {...props} {...control} />}
    </FieldLayout>
  );
}
