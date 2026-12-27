import {
  Checkbox,
  createTheme,
  Input,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

/** Серые тона тёмной темы: те же, что у фона и карточек в variables.scss */
const dark: MantineColorsTuple = [
  '#e9ecf2',
  '#c8ced8',
  '#aab2c0',
  '#8e97a6',
  '#3e4653',
  '#2f3540',
  '#22272f',
  '#181c23',
  '#0e1116',
  '#080a0d',
];

/** Лавандовый акцент. На оттенках 6 и темнее читается белый текст */
const violet: MantineColorsTuple = [
  '#f3f1ff',
  '#e6e2ff',
  '#cfc8ff',
  '#b5abfd',
  '#9c8ffa',
  '#8577f0',
  '#6f5fe0',
  '#6a5bd6',
  '#5d4ec4',
  '#5042ab',
];

/** Вид готовых компонентов Mantine. */
export const mantineTheme = createTheme({
  colors: { dark, violet },
  primaryColor: 'violet',
  primaryShade: { light: 6, dark: 7 },
  fontFamily: 'var(--font-family)',
  defaultRadius: 'md',
  radius: { md: '10px' },
  cursorType: 'pointer',
  components: {
    Input: Input.extend({
      defaultProps: { size: 'md' },
      vars: () => ({ wrapper: { '--input-height': 'var(--tap-size)', '--input-fz': 'var(--field-font-size)' } }),
    }),
    // Ошибка и подсказка под полем, а не над ним
    InputWrapper: Input.Wrapper.extend({
      defaultProps: { size: 'md', inputWrapperOrder: ['label', 'input', 'description', 'error'] },
      styles: {
        label: { marginBottom: 6, fontSize: 14, fontWeight: 600 },
        description: { marginTop: 6, fontSize: 13, color: 'var(--color-text-secondary)' },
        error: { marginTop: 6, fontSize: 13, color: 'var(--color-error)' },
      },
    }),
    Checkbox: Checkbox.extend({ defaultProps: { radius: 6 } }),
  },
});

export const mantineVariables: CSSVariablesResolver = () => {
  const shared = {
    '--mantine-color-body': 'var(--color-card)',
    '--mantine-color-text': 'var(--color-text)',
    '--mantine-color-error': 'var(--color-error)',
    '--mantine-color-placeholder': 'var(--color-placeholder)',
    '--mantine-color-default-border': 'var(--color-control-border)',
  };
  // Невыбранные варианты и полоса переключателя: стандартный серый на светлом стекле не виден
  const light = {
    ...shared,
    '--mantine-color-gray-1': 'var(--color-day-empty)',
    '--mantine-color-gray-2': 'var(--color-track)',
  };
  return { variables: {}, light, dark: shared };
};
