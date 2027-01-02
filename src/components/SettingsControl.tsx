import { useState } from 'react';
import { BackgroundField } from './BackgroundField';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { DialogPresence } from './DialogPresence';
import { SelectField } from './Field';
import { SettingsIcon } from './icons';
import { OptionGroup } from './OptionGroup';
import styles from './SettingsControl.module.scss';
import { setTheme, useThemeChoice, type ThemeChoice } from './theme';
import {
  describeZone,
  getDeviceZone,
  getZoneOptions,
  setTimeZone,
  useTimeZoneChoice,
} from './timeZone';
import { useCurrentTime } from './useToday';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

const ZONE_MODES: { value: 'auto' | 'manual'; label: string }[] = [
  { value: 'auto', label: 'Автоматически' },
  { value: 'manual', label: 'Вручную' },
];

/** Настройки этого устройства: на другом они могут быть свои. */
export function SettingsControl() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="quiet" aria-label="Настройки" onClick={() => setIsOpen(true)}>
        <SettingsIcon />
      </Button>
      <DialogPresence>
        {isOpen && <SettingsDialog onClose={() => setIsOpen(false)} />}
      </DialogPresence>
    </>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const theme = useThemeChoice();
  return (
    <Dialog
      title="Настройки"
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      }
    >
      <OptionGroup isSegmented label="Тема" options={THEMES} value={theme} onChange={setTheme} />
      <BackgroundField />
      <TimeZoneFields />
    </Dialog>
  );
}

function TimeZoneFields() {
  const choice = useTimeZoneChoice();
  const time = useCurrentTime();
  const zone = choice === 'auto' ? getDeviceZone() : choice;
  return (
    <div className={styles.zone}>
      <OptionGroup
        isSegmented
        label="Часовой пояс"
        options={ZONE_MODES}
        value={choice === 'auto' ? 'auto' : 'manual'}
        onChange={(mode) => setTimeZone(mode === 'auto' ? mode : zone)}
      />
      {choice !== 'auto' && (
        <SelectField
          isSearchable
          label="Город"
          hint="Можно ввести город или страну"
          options={getZoneOptions(zone)}
          value={zone}
          onChange={setTimeZone}
        />
      )}
      <p>
        Сейчас <strong>{time}</strong> ({describeZone(zone)}).{' '}
        {choice === 'auto'
          ? 'В поездке время поменяется само, вслед за устройством.'
          : 'В поездке время останется таким же.'}
      </p>
    </div>
  );
}
