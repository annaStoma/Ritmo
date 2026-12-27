import { useRef, useState, type ChangeEvent } from 'react';
import { toISODate } from '../domain/dates';
import type { AppData } from '../domain/types';
import { parseAppData, serializeAppData } from '../storage/appDataJson';
import { CorruptedDataError } from '../storage/DataStorage';
import { useAppStore } from '../store/useAppStore';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './DataActions.module.scss';
import { Dialog } from './Dialog';
import { downloadJson } from './downloadFile';
import { plural } from './plural';

type ImportState = { data: AppData } | { error: string } | null;

async function readImport(file: File): Promise<NonNullable<ImportState>> {
  try {
    return { data: parseAppData(await file.text()) };
  } catch (error) {
    return {
      error: error instanceof CorruptedDataError ? error.message : 'Не удалось прочитать файл.',
    };
  }
}

function describe({ periods, goals, entries }: AppData): string {
  return [
    plural(periods.length, 'период', 'периода', 'периодов'),
    plural(goals.length, 'цель', 'цели', 'целей'),
    plural(entries.length, 'отметка', 'отметки', 'отметок'),
  ].join(', ');
}

export function DataActions() {
  const status = useAppStore((state) => state.loadState.status);
  const data = useAppStore((state) => state.data);
  const replaceData = useAppStore((state) => state.replaceData);
  const inputRef = useRef<HTMLInputElement>(null);
  const [importState, setImportState] = useState<ImportState>(null);
  const close = () => setImportState(null);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const result = await readImport(file);
    input.value = ''; // чтобы тот же файл можно было выбрать ещё раз
    setImportState(result);
  };

  return (
    <div className={styles.actions}>
      <Button
        variant="quiet"
        disabled={status !== 'ready'}
        onClick={() => downloadJson(`ritmo-${toISODate(new Date())}.json`, serializeAppData(data))}
      >
        Экспорт
      </Button>
      <Button
        variant="quiet"
        disabled={status === 'loading' || status === 'failed'}
        onClick={() => inputRef.current?.click()}
      >
        Импорт
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Файл с данными"
        onChange={(event) => void handleFile(event)}
      />

      {importState && 'error' in importState && (
        <Dialog
          title="Файл не подошёл"
          onClose={close}
          footer={
            <Button variant="primary" onClick={close}>
              Понятно
            </Button>
          }
        >
          <p>{importState.error} Ваши данные не изменились.</p>
        </Dialog>
      )}

      {importState && 'data' in importState && (
        <ConfirmDialog
          title="Заменить все данные?"
          confirmLabel="Заменить"
          onConfirm={() => replaceData(importState.data)}
          onClose={close}
        >
          <p>В файле: {describe(importState.data)}.</p>
          <p>
            {status === 'corrupted'
              ? 'Повреждённые данные в браузере удалятся. Если они ещё нужны, сначала скачайте исходный файл.'
              : `Сейчас в приложении: ${describe(data)}. Они удалятся, вернуть их можно будет только из экспорта.`}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
