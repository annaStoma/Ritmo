import { CloseButton, Modal } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { memo, use, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import styles from './Dialog.module.scss';
import { CLOSE_DURATION, DialogClosingContext } from './dialogClosing';
import { focusIfLost, getMain } from './focusIfLost';

interface DialogProps {
  title: string;
  size?: 'normal' | 'wide';
  /** Высота не зависит от содержимого, оно прокручивается */
  fixedHeight?: 'normal' | 'tall';
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
}

/** Mantine ставит фокус на элемент с data-autofocus. Нам нужен первый в форме, а у группы выбранный. */
function markFirstControl(content: HTMLElement | null): void {
  const first = content?.querySelector<HTMLElement>('input, textarea, button');
  const isRadio = first instanceof HTMLInputElement && first.type === 'radio';
  const checked = isRadio ? content?.querySelector<HTMLElement>('input:checked') : null;
  (checked ?? first)?.setAttribute('data-autofocus', '');
}

/** Открыт ли внутри окна календарь, список или эмодзи. Они лежат вне окна, в конце страницы. */
const hasOpenDropdown = () => document.querySelector('[data-position][class*="-dropdown"]') !== null;

/** Пока окно закрывается, в нём остаётся то, что было: сохранённые данные уже не мелькнут. */
const Frozen = memo(
  ({ children }: { children: ReactNode; isFrozen: boolean }) => children,
  (_, next) => next.isFrozen,
);

/**
 * Открыт, пока отрисован. Чтобы закрыть, родитель убирает его в onClose.
 * Плавно закрывается внутри DialogPresence.
 */
export function Dialog({
  title,
  size = 'normal',
  fixedHeight,
  children,
  footer,
  onClose,
}: DialogProps) {
  const isPhone = useMediaQuery('(max-width: 639.98px)', false, { getInitialValueInEffect: false });
  const isClosing = use(DialogClosingContext);
  const wasDropdownOpen = useRef(false);
  const [opener] = useState(() => document.activeElement);

  // Возвращаем фокус на кнопку, которой окно открыли. Если её уже нет, на начало страницы
  useLayoutEffect(() => {
    if (isClosing && opener instanceof HTMLElement && opener !== document.body) {
      opener.focus({ preventScroll: true });
    }
    return () => focusIfLost(getMain);
  }, [isClosing, opener]);

  return (
    <Modal.Root
      opened={!isClosing}
      centered
      fullScreen={isPhone}
      size={size === 'wide' ? 680 : 560}
      radius={18}
      yOffset={24}
      closeOnClickOutside={false}
      returnFocus={false}
      transitionProps={{ transition: 'pop', duration: CLOSE_DURATION }}
      onClose={onClose}
    >
      <Modal.Overlay
        className={styles.overlay}
        blur={6}
        // Если открыт список, первый клик мимо закрывает только его, как и Esc
        onPointerDown={() => {
          wasDropdownOpen.current = hasOpenDropdown();
        }}
        onClick={() => {
          if (!wasDropdownOpen.current) onClose();
        }}
      />
      <Modal.Content classNames={{ content: styles.dialog }}>
        <div
          ref={markFirstControl}
          inert={isClosing}
          className={`${styles.content} ${fixedHeight ? styles[fixedHeight] : ''}`}
        >
          <Frozen isFrozen={isClosing}>
            <Modal.Title className={styles.title}>{title}</Modal.Title>
            <div className={styles.body}>{children}</div>
            <div className={styles.footer}>{footer}</div>
            {/* В конце, чтобы по Tab сначала шла форма */}
            <CloseButton className={styles.close} size={44} iconSize={20} aria-label="Закрыть" onClick={onClose} />
          </Frozen>
        </div>
      </Modal.Content>
    </Modal.Root>
  );
}
