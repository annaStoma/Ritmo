import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import styles from './Dialog.module.scss';
import { focusIfLost, getMain } from './focusIfLost';
import { CloseIcon } from './icons';

interface DialogProps {
  title: string;
  size?: 'normal' | 'wide' | 'large';
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
}

/** Открыт, пока отрисован. Чтобы закрыть, родитель убирает его в onClose. */
export function Dialog({ title, size = 'normal', children, footer, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Именно layout-эффект: close() возвращает фокус на кнопку, пока окно ещё в DOM
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Иначе Chrome ставит фокус на прокручиваемую область, а не на первое поле
    const first = dialog?.querySelector<HTMLElement>('input, textarea, button');
    const isRadio = first instanceof HTMLInputElement && first.type === 'radio';
    const checked = isRadio ? dialog?.querySelector<HTMLElement>('input:checked') : null;
    (checked ?? first)?.focus();
    return () => {
      dialog?.close();
      focusIfLost(getMain);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${styles[size]}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.content}>
        <h2 id={titleId}>{title}</h2>
        <div className={styles.body}>{children}</div>
        <div className={styles.footer}>{footer}</div>
        {/* В конце, чтобы при открытии фокус попадал в форму, а не на крестик */}
        <div className={styles.close}>
          <Button variant="quiet" aria-label="Закрыть" onClick={onClose}>
            <CloseIcon />
          </Button>
        </div>
      </div>
    </dialog>
  );
}
