import { Select, Textarea, TextInput } from '@mantine/core';
import { DateInput, TimePicker } from '@mantine/dates';
import { useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import { DATE_FORMAT, parseDateText } from './parseDateText';

interface FieldInfo {
  label: string;
  hint?: string;
  error?: string | null;
  /** Красная звёздочка у подписи */
  isRequired?: boolean;
}

interface ValueProps extends FieldInfo {
  value: string;
  onChange: (value: string) => void;
}

/** Под полем либо ошибка, либо подсказка. */
const getInfo = ({ label, hint, error, isRequired = false }: FieldInfo) => ({
  label,
  required: isRequired,
  error: error || undefined,
  description: error ? undefined : hint,
});

type InputProps = Pick<
  ComponentProps<'input'>,
  'inputMode' | 'autoComplete' | 'placeholder' | 'disabled'
>;

interface FieldExtras {
  inputRef?: Ref<HTMLInputElement>;
  /** Кнопка внутри поля справа */
  rightSection?: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  isRequired,
  inputRef,
  rightSection,
  onChange,
  ...props
}: ValueProps & InputProps & FieldExtras) {
  return (
    <TextInput
      {...props}
      {...(inputRef && { ref: inputRef })}
      rightSection={rightSection}
      {...getInfo({ label, hint, error, isRequired })}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  isRequired,
  onChange,
  ...props
}: ValueProps & { placeholder?: string }) {
  return (
    <Textarea
      {...props}
      {...getInfo({ label, hint, error, isRequired })}
      autosize
      minRows={2}
      maxRows={6}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

/** Пока список открыт, Esc закрывает только его, а не всё окно с формой. */
const getEscapeProps = (isOpen: boolean) => ({ 'data-mantine-stop-propagation': isOpen });

export function SelectField({
  label,
  hint,
  error,
  isRequired,
  options,
  isSearchable = false,
  onChange,
  ...props
}: ValueProps & {
  options: { value: string; label: string }[];
  /** Для длинного списка: можно начать вводить название */
  isSearchable?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Select
      {...props}
      {...getEscapeProps(isOpen)}
      onDropdownOpen={() => setIsOpen(true)}
      onDropdownClose={() => setIsOpen(false)}
      searchable={isSearchable}
      nothingFoundMessage="Ничего не нашлось"
      {...getInfo({ label, hint, error, isRequired })}
      data={options}
      allowDeselect={false}
      onChange={(value) => value && onChange(value)}
    />
  );
}

/** Дату можно выбрать в календаре или ввести: 31.03.2027. Значение в виде YYYY-MM-DD. */
export function DateField({
  label,
  hint,
  error,
  isRequired,
  value,
  onChange,
  min,
  max,
  isDisabled,
}: ValueProps & {
  min?: string;
  max?: string;
  /** Дни, которые нельзя выбрать */
  isDisabled?: (date: string) => boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <DateInput
      {...getInfo({ label, hint, error, isRequired })}
      value={value || null}
      valueFormat={DATE_FORMAT}
      dateParser={parseDateText}
      placeholder="ДД.ММ.ГГГГ"
      popoverProps={{ onOpen: () => setIsOpen(true), onClose: () => setIsOpen(false) }}
      {...getEscapeProps(isOpen)}
      minDate={min}
      maxDate={max}
      {...(isDisabled && { excludeDate: isDisabled })}
      ariaLabels={{ previousMonth: 'Предыдущий месяц', nextMonth: 'Следующий месяц' }}
      onChange={(next) => onChange(next ?? '')}
    />
  );
}

/** Значение в виде HH:mm, пустая строка, пока время не введено целиком. */
export function TimeField({ label, hint, error, isRequired, value, onChange }: ValueProps) {
  // Открытием управляем сами: встроенное не закрывает список по Esc
  const [isOpen, setIsOpen] = useState(false);
  const inputProps = getEscapeProps(isOpen);
  return (
    <TimePicker
      {...getInfo({ label, hint, error, isRequired })}
      value={value}
      withDropdown
      minutesStep={5}
      hoursInputLabel={`${label}, часы`}
      minutesInputLabel={`${label}, минуты`}
      popoverProps={{ opened: isOpen, onChange: setIsOpen }}
      hoursInputProps={{ 'aria-invalid': Boolean(error), ...inputProps }}
      minutesInputProps={inputProps}
      onFocusCapture={() => setIsOpen(true)}
      onClick={() => setIsOpen(true)}
      onBlurCapture={() => setIsOpen(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false);
      }}
      onChange={onChange}
    />
  );
}
