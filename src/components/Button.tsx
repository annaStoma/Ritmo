import { Button as MantineButton } from '@mantine/core';
import type { ComponentProps } from 'react';
import styles from './Button.module.scss';

interface ButtonProps
  extends Pick<
    ComponentProps<'button'>,
    'type' | 'form' | 'disabled' | 'aria-label' | 'onClick' | 'children'
  > {
  variant?: 'primary' | 'secondary' | 'accent' | 'quiet' | 'danger' | 'quietDanger';
  /** Ниже обычной: для строк списка */
  isSmall?: boolean;
}

const LOOKS = {
  primary: { variant: 'filled' },
  secondary: { variant: 'default' },
  // Заметнее обычной, но не спорит с главной кнопкой страницы
  accent: { variant: 'light' },
  quiet: { variant: 'subtle', color: 'gray' },
  // Для удаления. Оттенок 9, чтобы белый текст хорошо читался
  danger: { variant: 'filled', color: 'red.9' },
  quietDanger: { variant: 'subtle', color: 'red' },
};

export function Button({ variant = 'secondary', isSmall = false, ...props }: ButtonProps) {
  return (
    <MantineButton
      {...LOOKS[variant]}
      {...props}
      classNames={{ root: `${styles.button} ${styles[variant]} ${isSmall ? styles.small : ''}`, label: styles.label }}
    />
  );
}
