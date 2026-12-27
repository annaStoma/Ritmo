import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { CLOSE_DURATION, DialogClosingContext } from './dialogClosing';

interface Shown {
  node: ReactNode;
  isOpen: boolean;
  /** Новое на каждое открытие: иначе окно, открытое сразу после закрытия, взяло бы прежнее состояние */
  id: number;
}

/**
 * Даёт окну плавно закрыться. Внутри одно окно с условием: {isOpen && <SomeDialog />}.
 * Когда условие перестаёт выполняться, окно ещё немного остаётся на экране, но уже не работает.
 */
export function DialogPresence({ children }: { children: ReactNode }) {
  const isOpen = Boolean(children);
  const [shown, setShown] = useState<Shown>({ node: null, isOpen: false, id: 0 });

  if (isOpen && shown.node !== children) {
    setShown({ node: children, isOpen, id: shown.isOpen ? shown.id : shown.id + 1 });
  } else if (!isOpen && shown.isOpen) {
    setShown({ ...shown, isOpen });
  }

  const isClosing = !isOpen && Boolean(shown.node);
  useEffect(() => {
    if (!isClosing) return;
    const timer = setTimeout(
      () => setShown((current) => ({ ...current, node: null })),
      CLOSE_DURATION,
    );
    return () => clearTimeout(timer);
  }, [isClosing]);

  return (
    <DialogClosingContext value={isClosing}>
      <Fragment key={shown.id}>{shown.node}</Fragment>
    </DialogClosingContext>
  );
}
