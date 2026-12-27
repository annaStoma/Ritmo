import { useState } from 'react';
import { EMPTY_DATA, type LoadState } from '../store/createAppStore';
import { useAppStore } from '../store/useAppStore';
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
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  return (
    <section className={styles.card} role="alert">
      {state.status === 'corrupted' ? (
        <>
          <h1>Не получилось прочитать данные</h1>
          <p>{state.message}</p>
          <p>
            Данные остались в браузере без изменений. Скачайте исходный файл, чтобы не потерять его.
            Если есть экспорт, загрузите его через «Импорт».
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
              onConfirm={() => replaceData(EMPTY_DATA)}
              onClose={() => setIsConfirmOpen(false)}
            >
              <p>Повреждённые данные удалятся из браузера. Вернуть их можно будет только из скачанного файла.</p>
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
