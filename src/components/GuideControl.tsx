import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { DialogPresence } from './DialogPresence';
import { GuideDialog } from './GuideDialog';
import { markGuideSeen, useGuideSeen } from './guideSeen';
import { HelpIcon } from './icons';

/** Кнопка «Инфо». Тому, у кого ещё нет задач, знакомство открывается само. */
export function GuideControl({ iconClassName }: { iconClassName: string | undefined }) {
  const isReady = useAppStore((state) => state.loadState.status === 'ready');
  const hasGoals = useAppStore((state) => state.data.goals.length > 0);
  const isSeen = useGuideSeen();
  const [isOpen, setIsOpen] = useState(false);

  // Кто уже пользуется приложением, тому показывать не нужно, даже если потом удалит все задачи
  useEffect(() => {
    if (hasGoals) markGuideSeen();
  }, [hasGoals]);

  const close = () => {
    setIsOpen(false);
    markGuideSeen();
  };

  return (
    <>
      <button type="button" aria-label="Инфо: как пользоваться Ritmo" onClick={() => setIsOpen(true)}>
        <span className={iconClassName}>
          <HelpIcon />
        </span>
        <span>Инфо</span>
      </button>
      <DialogPresence>
        {(isOpen || (isReady && !hasGoals && !isSeen)) && <GuideDialog onClose={close} />}
      </DialogPresence>
    </>
  );
}
