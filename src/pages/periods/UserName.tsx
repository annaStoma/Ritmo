import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { DialogPresence } from '../../components/DialogPresence';
import { Field } from '../../components/Field';
import { EditIcon } from '../../components/icons';
import { guardEdit } from '../../components/useSyncWarning';
import { useAppStore } from '../../store/useAppStore';
import styles from './UserName.module.scss';

/** Приветствие по имени над списком сроков. Имя можно ввести, изменить или убрать. */
export function UserName() {
  const name = useAppStore((state) => state.data.userName);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className={styles.user}>
      {name && <p>Привет, {name}!</p>}
      <Button
        variant="quiet"
        aria-label={name ? 'Изменить имя' : undefined}
        onClick={guardEdit(() => setIsOpen(true))}
      >
        <EditIcon />
        {!name && 'Указать имя'}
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
