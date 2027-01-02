import { useId, useMemo } from 'react';
import { BACKGROUNDS, setBackground, useBackgroundChoice } from './background';
import styles from './BackgroundField.module.scss';
import { drawPreviews } from './backgroundPainter';
import { useTheme } from './theme';

/** Выбор фона по картинкам. Внутри радиокнопки, поэтому стрелки на клавиатуре работают сами. */
export function BackgroundField() {
  const name = useId();
  const choice = useBackgroundChoice();
  const theme = useTheme();
  const previews = useMemo(() => drawPreviews(theme), [theme]);
  // Браузер не умеет рисовать такие фоны, выбирать не из чего
  if (!previews) return null;
  return (
    <fieldset className={styles.field}>
      <legend>Фон</legend>
      <div className={styles.options}>
        {BACKGROUNDS.map(({ value, label }) => (
          <label key={value} className={styles.option}>
            <input
              type="radio"
              name={name}
              checked={value === choice}
              onChange={() => setBackground(value)}
            />
            <span
              className={styles.picture}
              style={value === 'plain' ? undefined : { backgroundImage: `url(${previews[value]})` }}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
