import { useAppStore } from '../store/useAppStore';
import { Button } from './Button';
import styles from './SaveError.module.scss';

export function SaveError() {
  const saveFailed = useAppStore((state) => state.saveFailed);
  const save = useAppStore((state) => state.save);
  if (!saveFailed) return null;

  return (
    <div className={styles.banner} role="alert">
      <p>
        <strong>Последние изменения не сохранились.</strong> Не закрывайте страницу: повторите или
        скачайте данные через «Экспорт».
      </p>
      <Button onClick={() => void save()}>Повторить</Button>
    </div>
  );
}
