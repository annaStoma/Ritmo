import {
  Checkbox,
  createTheme,
  Input,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

/** Серые тона тёмной темы: те же, что у фона и карточек в variables.scss */
const dark: MantineColorsTuple = [
  '#f0f0f2',
  '#d2d3d8',
  '#abacb4',
  '#888991',
  '#43444c',
  '#303137',
  '#26272d',
  '#1d1e23',
  '#141519',
  '#0b0c0f',
];

/** Главный цвет светлой темы, синий. На оттенках 6 и темнее читается белый текст */
const brand: MantineColorsTuple = [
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

/** Он же в тёмной теме, рыжий */
const DARK_BRAND = [
  '#fff1ea',
  '#ffdccb',
  '#ffc0a2',
  '#ffa376',
  '#ff8a4c',
  '#e86f36',
  '#d45c2e',
  '#c24e28',
  '#a13f20',
  '#7f3119',
];

/** Вид готовых компонентов Mantine. */
export const mantineTheme = createTheme({
  colors: { dark, brand },
  primaryColor: 'brand',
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
  const dark = {
    ...shared,
    ...Object.fromEntries(DARK_BRAND.map((color, shade) => [`--mantine-color-brand-${shade}`, color])),
  };
  return { variables: {}, light, dark };
};
