import { useState } from 'react';
import { EMPTY_DATA, type LoadState } from '../store/createAppStore';
import { useAppStore } from '../store/useAppStore';
import { useSync } from '../sync/useSync';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { downloadJson } from './downloadFile';
import styles from './LoadError.module.scss';

interface LoadErrorProps {
  state: Extract<LoadState, { status: 'corrupted' | 'failed' }>;
}

export function LoadError({ state }: LoadErrorProps) {
  const load = useAppStore((store) => store.load);
  const replaceData = useAppStore((store) => store.replaceData);
  const { account, forgetLast } = useSync();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  return (
    <section className={styles.card} role="alert">
      {state.status === 'corrupted' ? (
        <>
          <h1>Не получилось прочитать данные</h1>
          <p>{state.message}</p>
          <p>
            Данные остались в браузере без изменений. Скачайте исходный файл, чтобы не потерять его.
          </p>
          <div className={styles.actions}>
            <Button variant="primary" onClick={() => downloadJson('ritmo-source.json', state.raw)}>
              Скачать исходный файл
            </Button>
            <Button onClick={() => setIsConfirmOpen(true)}>Начать заново</Button>
          </div>
          {isConfirmOpen && (
            <ConfirmDialog
              title="Начать заново?"
              confirmLabel="Удалить и начать"
              onConfirm={() => {
                // Иначе пустые данные ушли бы на Диск как удаление
                forgetLast();
                replaceData(EMPTY_DATA);
              }}
              onClose={() => setIsConfirmOpen(false)}
            >
              <p>
                Повреждённые данные удалятся из браузера.{' '}
                {account
                  ? 'После синхронизации загрузятся данные с вашего Диска.'
                  : 'Останется только скачанный файл, если вы его сохранили.'}
              </p>
            </ConfirmDialog>
          )}
        </>
      ) : (
        <>
          <h1>Хранилище недоступно</h1>
          <p>Проверьте, что браузер разрешает этому сайту сохранять данные.</p>
          <Button variant="primary" onClick={() => void load()}>
            Повторить
          </Button>
        </>
      )}
    </section>
  );
}
