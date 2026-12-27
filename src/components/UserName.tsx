import { useId, useState, type FormEvent } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import { Field } from './Field';
import { UserIcon } from './icons';
import { guardEdit } from './useSyncWarning';
import { useAppStore } from '../store/useAppStore';
import styles from './UserName.module.scss';

/** Пользователь в шапке: кружок с первой буквой имени и приветствие. Нажатие открывает имя. */
export function UserName() {
  const isReady = useAppStore((state) => state.loadState.status === 'ready');
  const name = useAppStore((state) => state.data.userName);
  const [isOpen, setIsOpen] = useState(false);
  if (!isReady) return null;

  const [initial] = name ?? '';
  return (
    <div className={styles.user}>
      <Button
        variant="quiet"
        aria-label={name ? `Привет, ${name}! Изменить имя` : 'Указать имя'}
        onClick={guardEdit(() => setIsOpen(true))}
      >
        <span className={styles.avatar}>{initial?.toUpperCase() ?? <UserIcon />}</span>
        {name && <span className={styles.greeting}>Привет, {name}!</span>}
      </Button>
      <DialogPresence>
        {isOpen && <UserNameDialog name={name ?? ''} onClose={() => setIsOpen(false)} />}
      </DialogPresence>
    </div>
  );
}

function UserNameDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const update = useAppStore((state) => state.update);
  const [value, setValue] = useState(name);
  const formId = useId();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    update((data) => ({ ...data, userName: value.trim() }));
    onClose();
  };

  return (
    <Dialog
      title="Ваше имя"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" type="submit" form={formId}>
            Сохранить
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit}>
        <Field
          label="Имя"
          hint="Хранится вместе с целями. Чтобы убрать имя, оставьте поле пустым"
          autoComplete="given-name"
          value={value}
          onChange={setValue}
        />
      </form>
    </Dialog>
  );
}
