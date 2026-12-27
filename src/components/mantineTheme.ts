import {
  Checkbox,
  createTheme,
  Input,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

/** Серые тона тёмной темы: те же, что у фона и карточек в variables.scss */
const dark: MantineColorsTuple = [
  '#ededef',
  '#cbcbd0',
  '#a9a9b0',
  '#8c8c94',
  '#46464c',
  '#2f2f34',
  '#212124',
  '#161618',
  '#0a0a0b',
  '#050506',
];

/** Вид готовых компонентов Mantine. */
export const mantineTheme = createTheme({
  colors: { dark },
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
  return { variables: {}, light: shared, dark: shared };
};
