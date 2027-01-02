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

/** Запасной основной цвет. На странице его заменяет --brand, см. mantineVariables */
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
  const tint = (percent: number) => `color-mix(in srgb, var(--brand) ${percent}%, transparent)`;
  const shared = {
    // Основной цвет зависит от выбранного фона
    '--mantine-color-brand-4': 'color-mix(in srgb, var(--brand) 70%, white)',
    '--mantine-color-brand-6': 'var(--brand)',
    '--mantine-color-brand-7': 'var(--brand)',
    '--mantine-color-brand-filled': 'var(--brand)',
    '--mantine-color-brand-filled-hover': 'color-mix(in srgb, var(--brand) 88%, black)',
    '--mantine-color-brand-light': tint(14),
    '--mantine-color-brand-light-hover': tint(20),
    '--mantine-color-brand-light-color': 'var(--color-accent)',
    '--mantine-color-brand-outline': 'var(--color-accent)',
    '--mantine-color-brand-outline-hover': tint(8),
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
  const dark = { ...shared, '--mantine-color-brand-4': 'var(--brand-soft)' };
  return { variables: {}, light, dark };
};
