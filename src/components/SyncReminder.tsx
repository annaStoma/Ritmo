import { CloseButton } from '@mantine/core';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale/ru';
import { useState, type ReactNode } from 'react';
import { useAppStore } from '../store/useAppStore';
import { isSyncAvailable, useSync } from '../sync/useSync';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import { markLoginHintSeen, useLoginHintSeen } from './seenFlag';
import styles from './SyncReminder.module.scss';
import { readSyncWarning, useEditLock, useSyncWarning } from './useSyncWarning';

const describeLast = (syncedAt: number | null) =>
  syncedAt === null
    ? 'Синхронизации с Google Диском ещё не было.'
    : `Последняя синхронизация была ${format(syncedAt, 'd MMMM в HH:mm', { locale: ru })}.`;

/** Предложение войти, уведомление о старых данных и окно, которое открывается при попытке их изменить. */
export function SyncReminder() {
  const warning = useSyncWarning();
  const status = useSync((state) => state.status);
  const isOpen = useEditLock((state) => state.isOpen);
  const hasGoals = useAppStore((state) => state.data.goals.length > 0);
  const isLoginHintSeen = useLoginHintSeen();
  const isLoginHintShown = isSyncAvailable && status === 'off' && hasGoals && !isLoginHintSeen;
  const isLocked = warning === 'locked';
  // Об ошибке уже говорит SyncErrorBanner
  const isToastShown =
    (isLocked && status !== 'syncing') || (warning === 'unreachable' && status !== 'error');

  return (
    <>
      {isToastShown && <WarningToast key={warning} isLocked={isLocked} />}
      {isLoginHintShown && <LoginHint />}
      <DialogPresence>{isOpen && isLocked && <LockDialog />}</DialogPresence>
    </>
  );
}

function WarningToast({ isLocked }: { isLocked: boolean }) {
  const { syncedAt, connect } = useSync();
  const [isClosed, setIsClosed] = useState(false);
  if (isClosed) return null;
  return (
    <Toast
      title={isLocked ? 'Нужна синхронизация' : 'Данные могут быть старыми'}
      onClose={() => setIsClosed(true)}
    >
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
    </Toast>
  );
}

/** Появляется после первой задачи у того, кто не вошёл. Закрытое больше не показываем. */
function LoginHint() {
  const connect = useSync((state) => state.connect);
  return (
    <Toast title="Сохраните задачи на Google Диск" onClose={markLoginHintSeen}>
      <p>
        Сейчас они есть только в этом браузере: если очистить его данные, задачи пропадут, а на
        другом устройстве их не будет. Войдите через Google, и они сохранятся на вашем Диске.
      </p>
      <Button variant="primary" onClick={() => void connect()}>
        Войти через Google
      </Button>
    </Toast>
  );
}

interface ToastProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
}

function Toast({ title, children, onClose }: ToastProps) {
  return (
    <div className={styles.toast} role="status">
      <div className={styles.text}>
        <strong>{title}</strong>
        {children}
      </div>
      <CloseButton size={44} iconSize={18} aria-label="Скрыть" onClick={onClose} />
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
