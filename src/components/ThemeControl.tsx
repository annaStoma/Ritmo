import { useState } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import { ThemeIcon } from './icons';
import { OptionGroup } from './OptionGroup';
import { setTheme, useThemeChoice, type ThemeChoice } from './theme';

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

export function ThemeControl() {
  const choice = useThemeChoice();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <Button variant="quiet" aria-label="Тема оформления" onClick={() => setIsOpen(true)}>
        <ThemeIcon />
      </Button>
      <DialogPresence>
        {isOpen && (
          <Dialog
            title="Оформление"
            onClose={close}
            footer={
              <Button variant="primary" onClick={close}>
                Готово
              </Button>
            }
          >
            <OptionGroup isSegmented label="Тема" options={OPTIONS} value={choice} onChange={setTheme} />
          </Dialog>
        )}
      </DialogPresence>
    </>
  );
}
