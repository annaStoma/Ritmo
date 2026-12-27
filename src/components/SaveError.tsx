import { serializeAppData } from '../storage/appDataJson';
import { useAppStore } from '../store/useAppStore';
import { Button } from './Button';
import { downloadJson } from './downloadFile';
import styles from './SaveError.module.scss';

export function SaveError() {
  const saveFailed = useAppStore((state) => state.saveFailed);
  const save = useAppStore((state) => state.save);
  const data = useAppStore((state) => state.data);
  if (!saveFailed) return null;

  return (
    <div className={styles.banner} role="alert">
      <p>
        <strong>Последние изменения не сохранились.</strong> Не закрывайте страницу: повторите или
        скачайте данные.
      </p>
      <div className={styles.actions}>
        <Button onClick={() => downloadJson('ritmo-data.json', serializeAppData(data))}>
          Скачать
        </Button>
        <Button onClick={() => void save()}>Повторить</Button>
      </div>
    </div>
  );
}
