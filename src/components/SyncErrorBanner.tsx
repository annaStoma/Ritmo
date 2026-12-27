import { useSync } from '../sync/useSync';
import { Button } from './Button';
import styles from './SaveError.module.scss';

export function SyncErrorBanner() {
  const { status, error, connect } = useSync();
  if (status !== 'error' || !error) return null;

  return (
    <div className={styles.banner} role="alert">
      <p>
        <strong>Данные не синхронизировались.</strong> {error} В этом браузере они сохранены.
      </p>
      <Button onClick={() => void connect()}>Повторить</Button>
    </div>
  );
}
