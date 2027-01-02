import {
  Checkbox,
  createTheme,
  Input,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

/** Серые тона тёмной темы: те же, что у фона и карточек в variables.scss */
const dark: MantineColorsTuple = [
  '#eef2f7',
  '#ccd5e0',
  '#a7b2c2',
  '#8b97a8',
  '#4b596b',
  '#3a4655',
  '#303a48',
  '#262e3a',
  '#1b212b',
  '#0d1014',
];

/** Синий. На оттенках 6 и темнее читается белый текст */
const blue: MantineColorsTuple = [
  '#e9f4fe',
  '#d3e8fd',
  '#a6d1fb',
  '#75b8f8',
  '#47a2f5',
  '#2490ef',
  '#1873cf',
  '#1467bb',
  '#10549a',
  '#0d447d',
];

/** Вид готовых компонентов Mantine. */
export const mantineTheme = createTheme({
  colors: { dark, blue },
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 7 },
  fontFamily: 'var(--font-family)',
  defaultRadius: 'md',
  radius: { md: '14px' },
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
  // Невыбранные варианты и полоса переключателя: стандартный серый на светлом фоне не виден
  const light = {
    ...shared,
    '--mantine-color-gray-1': 'var(--color-day-empty)',
    '--mantine-color-gray-2': 'var(--color-track)',
  };
  return { variables: {}, light, dark: shared };
};
