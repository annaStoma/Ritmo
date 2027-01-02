import { ColorPicker } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { getGoalColors, isCustomColor } from '../../components/goalColors';
import { OptionGroup } from '../../components/OptionGroup';
import type { CustomColor, GoalColor } from '../../domain/types';
import styles from './ColorField.module.scss';
import { COLORS } from './goalForm';

const CUSTOM = 'custom';

/** Заметно отличаются и от готовых цветов, и друг от друга */
const SUGGESTED: CustomColor[] = [
  '#eab308',
  '#14b8a6',
  '#a0623a',
  '#4f5bd5',
  '#e052c4',
  '#7fb800',
  '#64809c',
];

interface ColorFieldProps {
  value: GoalColor;
  /** Цвета других задач: свой цвет сначала предлагается такой, какого ещё нет */
  usedColors: GoalColor[];
  onChange: (color: GoalColor) => void;
}

/** Цвет задачи: один из готовых или свой. */
export function ColorField({ value, usedColors, onChange }: ColorFieldProps) {
  const isCustom = isCustomColor(value);
  // Запоминается, чтобы не пропал, если посмотреть готовые цвета и вернуться
  const [custom, setCustom] = useState<CustomColor>(() => {
    if (isCustom) return value;
    return SUGGESTED.find((color) => !usedColors.includes(color)) ?? '#eab308';
  });

  const changeCustom = (color: string) => {
    if (!isCustomColor(color)) return;
    setCustom(color);
    onChange(color);
  };

  const options: { value: GoalColor | typeof CUSTOM; label: ReactNode }[] = [
    ...COLORS.map(({ value: color, label }) => ({
      value: color,
      label: (
        <span className={styles.color}>
          <span className={styles.swatch} style={getGoalColors(color)} />
          {label}
        </span>
      ),
    })),
    {
      value: CUSTOM,
      label: (
        <span className={styles.color}>
          <span
            className={`${styles.swatch} ${isCustom ? '' : styles.rainbow}`}
            style={getGoalColors(custom)}
          />
          Свой цвет
        </span>
      ),
    },
  ];

  return (
    <div className={styles.field}>
      <OptionGroup
        label="Цвет"
        options={options}
        value={isCustom ? CUSTOM : value}
        onChange={(next) => onChange(next === CUSTOM ? custom : next)}
      />
      {isCustom && (
        <ColorPicker
          fullWidth
          className={styles.picker}
          format="hex"
          value={value}
          swatches={SUGGESTED}
          swatchesPerRow={SUGGESTED.length}
          saturationLabel="Насыщенность и яркость"
          hueLabel="Оттенок"
          onChange={changeCustom}
        />
      )}
    </div>
  );
}
