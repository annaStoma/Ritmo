import { Popover, type MantineTransition } from '@mantine/core';
import { Button } from '../../components/Button';
import { getGoalColors } from '../../components/goalColors';
import { HelpIcon } from '../../components/icons';
import type { Goal } from '../../domain/types';
import { DayLegend } from './DayLegend';
import styles from './LegendButton.module.scss';

/** Облачко вырастает из кнопки. Из какого угла, решают стили */
const GROW: MantineTransition = {
  in: { opacity: 1, transform: 'scale(1)' },
  out: { opacity: 0, transform: 'scale(0.3)' },
  transitionProperty: 'transform, opacity',
};

/** Знак вопроса, по нажатию показывает обозначения календаря. */
export function LegendButton({ goal }: { goal: Goal }) {
  return (
    <Popover
      withArrow
      trapFocus
      returnFocus
      position="bottom-start"
      arrowPosition="center"
      arrowSize={12}
      offset={8}
      width="min(350px, calc(100vw - 32px))"
      transitionProps={{ transition: GROW, duration: 200 }}
      classNames={{ dropdown: styles.cloud }}
    >
      <Popover.Target>
        <Button variant="quiet" aria-label="Что означают цвета в календаре">
          <HelpIcon />
        </Button>
      </Popover.Target>
      {/* Облачко рисуется вне страницы, поэтому цвета цели задаём ему отдельно */}
      <Popover.Dropdown style={getGoalColors(goal.color)}>
        <DayLegend kind={goal.kind} />
      </Popover.Dropdown>
    </Popover>
  );
}
