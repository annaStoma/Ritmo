import { ActionIcon, Loader, Popover } from '@mantine/core';
import { lazy, Suspense, useRef, useState, type ComponentProps } from 'react';
import { Field } from './Field';
import { EmojiIcon } from './icons';
import { insertText } from './insertText';
import styles from './NameField.module.scss';

const EmojiPanel = lazy(() => import('./EmojiPanel'));

type NameFieldProps = Omit<ComponentProps<typeof Field>, 'label' | 'inputRef' | 'rightSection'>;

/** Поле «Название» с выбором эмодзи. Эмодзи встаёт туда, где был курсор. */
export function NameField(props: NameFieldProps) {
  const { value, onChange } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const insert = (emoji: string) => {
    const input = inputRef.current;
    const result = insertText(value, emoji, input?.selectionStart, input?.selectionEnd);
    onChange(result.text);
    setIsOpen(false);
    // После того как закрывшаяся панель вернёт фокус на кнопку
    setTimeout(() => {
      input?.focus();
      input?.setSelectionRange(result.cursor, result.cursor);
    }, 50);
  };

  return (
    <Field
      {...props}
      label="Название"
      inputRef={inputRef}
      rightSection={
        <Popover
          opened={isOpen}
          onChange={setIsOpen}
          trapFocus
          returnFocus
          position="bottom-end"
          width="min(330px, calc(100vw - 32px))"
          classNames={{ dropdown: styles.dropdown }}
        >
          <Popover.Target>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              aria-label="Добавить эмодзи"
              onClick={() => setIsOpen(!isOpen)}
            >
              <EmojiIcon />
            </ActionIcon>
          </Popover.Target>
          <Popover.Dropdown aria-label="Эмодзи">
            <Suspense
              fallback={
                <div className={styles.loader}>
                  <Loader size="sm" />
                </div>
              }
            >
              <EmojiPanel onSelect={insert} />
            </Suspense>
          </Popover.Dropdown>
        </Popover>
      }
    />
  );
}
