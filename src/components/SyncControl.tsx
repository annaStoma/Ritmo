import { format } from 'date-fns';
import { ru } from 'date-fns/locale/ru';
import { useState } from 'react';
import type { SyncStatus } from '../sync/createSync';
import { IS_TRIAL, isSyncAvailable, useSync } from '../sync/useSync';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import { focusIfLost, getMain } from './focusIfLost';
import { CloudIcon } from './icons';
import styles from './SyncControl.module.scss';
import { useSyncWarning } from './useSyncWarning';

const STATUS_TEXT: Record<SyncStatus, string> = {
  off: '',
  syncing: 'Синхронизация…',
  synced: 'Сохранено на Диске',
  needsLogin: '',
  offline: 'Нет сети',
  error: 'Не синхронизировано',
};

/** Вход через Google, а после него статус синхронизации. */
export function SyncControl() {
  const { status, connect } = useSync();
  const warning = useSyncWarning();
  const [isOpen, setIsOpen] = useState(false);
  if (IS_TRIAL) return <span className={styles.trial}>Тестовая версия</span>;
  if (!isSyncAvailable) return null;

  if (status === 'off') {
    return <Button onClick={() => void connect()}>Войти через Google</Button>;
  }
  const needsSync = status === 'needsLogin' || (warning === 'locked' && status !== 'syncing');
  const pulse = needsSync && warning ? styles[warning] : '';
  return (
    <div className={styles.control}>
      <span className={styles.status} role="status">
        {needsSync ? '' : STATUS_TEXT[status]}
      </span>
      {needsSync && (
        <Button variant="primary" onClick={() => void connect()}>
          Синхронизировать
        </Button>
      )}
      <span className={`${styles.cloud} ${pulse}`}>
        <Button
          variant="quiet"
          aria-label={pulse ? 'Google Диск, нужна синхронизация' : 'Google Диск'}
          onClick={() => setIsOpen(true)}
        >
          <CloudIcon />
        </Button>
      </span>
      <DialogPresence>
        {isOpen && <SyncDialog onClose={() => setIsOpen(false)} />}
      </DialogPresence>
    </div>
  );
}

function SyncDialog({ onClose }: { onClose: () => void }) {
  const { status, account, syncedAt, connect, disconnect, hasUnsaved } = useSync();
  const [isLeaving, setIsLeaving] = useState(false);

  if (isLeaving) {
    return (
      <Dialog
        title="Выйти из Google Диска?"
        onClose={() => setIsLeaving(false)}
        footer={
          <>
            <Button onClick={() => setIsLeaving(false)}>Отмена</Button>
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                // Кнопка с облаком, куда вернулся фокус, исчезнет
                void disconnect().then(() => focusIfLost(getMain));
              }}
            >
              Выйти
            </Button>
          </>
        }
      >
        {hasUnsaved() && (
          <p>
            <strong>Последние изменения ещё не на Диске и пропадут.</strong> Чтобы их сохранить,
            сначала синхронизируйте.
          </p>
        )}
        <p>
          Данные удалятся из этого браузера, но останутся на вашем Диске. Когда вы войдёте снова, они
          вернутся.
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Google Диск"
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => setIsLeaving(true)}>Выйти</Button>
          <Button variant="primary" disabled={status === 'syncing'} onClick={() => void connect()}>
            Синхронизировать
          </Button>
        </>
      }
    >
      <p className={styles.account}>{account?.email}</p>
      <p>
        {syncedAt === null
          ? 'Синхронизации ещё не было.'
          : `Последняя синхронизация ${format(syncedAt, 'd MMMM в HH:mm', { locale: ru })}.`}
      </p>
      <p className={styles.note}>
        Данные лежат на вашем Диске в файле ritmo-data.json. Другие файлы Ritmo не видит.
      </p>
    </Dialog>
  );
}
