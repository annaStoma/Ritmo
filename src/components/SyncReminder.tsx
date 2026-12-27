import { CloseButton } from '@mantine/core';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale/ru';
import { useState } from 'react';
import { useSync } from '../sync/useSync';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import styles from './SyncReminder.module.scss';
import { readSyncWarning, useEditLock, useSyncWarning } from './useSyncWarning';

const describeLast = (syncedAt: number | null) =>
  syncedAt === null
    ? 'Синхронизации с Google Диском ещё не было.'
    : `Последняя синхронизация была ${format(syncedAt, 'd MMMM в HH:mm', { locale: ru })}.`;

/** Уведомление о старых данных и окно, которое открывается при попытке их изменить. */
export function SyncReminder() {
  const warning = useSyncWarning();
  const status = useSync((state) => state.status);
  const isOpen = useEditLock((state) => state.isOpen);
  const isLocked = warning === 'locked';
  // Об ошибке уже говорит SyncErrorBanner
  const isToastShown =
    (isLocked && status !== 'syncing') || (warning === 'unreachable' && status !== 'error');

  return (
    <>
      {isToastShown && <Toast key={warning} isLocked={isLocked} />}
      <DialogPresence>{isOpen && isLocked && <LockDialog />}</DialogPresence>
    </>
  );
}

function Toast({ isLocked }: { isLocked: boolean }) {
  const { syncedAt, connect } = useSync();
  const [isClosed, setIsClosed] = useState(false);
  if (isClosed) return null;
  return (
    <div className={styles.toast} role="status">
      <div className={styles.text}>
        <strong>{isLocked ? 'Нужна синхронизация' : 'Данные могут быть старыми'}</strong>
        <p>
          {describeLast(syncedAt)}{' '}
          {isLocked
            ? 'Пока вы не синхронизируете, менять данные нельзя.'
            : 'Сейчас нет сети. Менять данные можно, на Диск они попадут при следующей синхронизации.'}
        </p>
        {isLocked && (
          <Button variant="primary" onClick={() => void connect()}>
            Синхронизировать
          </Button>
        )}
      </div>
      <CloseButton size={44} iconSize={18} aria-label="Скрыть" onClick={() => setIsClosed(true)} />
    </div>
  );
}

function LockDialog() {
  const { status, syncedAt, connect } = useSync();
  const close = () => useEditLock.setState({ isOpen: false });
  return (
    <Dialog
      title="Сначала синхронизируйте"
      onClose={close}
      footer={
        <>
          <Button onClick={close}>Закрыть</Button>
          <Button
            variant="primary"
            disabled={status === 'syncing'}
            onClick={() =>
              void connect().then(() => {
                // Если вход отменили, окно остаётся
                if (readSyncWarning() !== 'locked') close();
              })
            }
          >
            Синхронизировать
          </Button>
        </>
      }
    >
      <p>
        {describeLast(syncedAt)} С тех пор данные могли измениться на другом устройстве, поэтому
        здесь их пока можно только смотреть.
      </p>
    </Dialog>
  );
}
