import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import 'dayjs/locale/ru';
import type { ReactNode } from 'react';
import { mantineTheme, mantineVariables } from './mantineTheme';
import { useTheme } from './theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <MantineProvider
      theme={mantineTheme}
      cssVariablesResolver={mantineVariables}
      forceColorScheme={useTheme()}
    >
      <DatesProvider settings={{ locale: 'ru', firstDayOfWeek: 1, weekendDays: [] }}>{children}</DatesProvider>
    </MantineProvider>
  );
}
