import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import styles from './Dialog.module.scss';
import { CloseIcon } from './icons';

interface DialogProps {
  title: string;
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
}

/** Открыт, пока отрисован. Чтобы закрыть, родитель убирает его в onClose. */
export function Dialog({ title, children, footer, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Именно layout-эффект: close() возвращает фокус на кнопку, пока окно ещё в DOM
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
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
