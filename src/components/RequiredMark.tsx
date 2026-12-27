import { VisuallyHidden } from '@mantine/core';
import styles from './RequiredMark.module.scss';

/** Красная звёздочка у подписи группы. У обычных полей такую же рисует Mantine. */
export function RequiredMark() {
  return (
    <>
      <span className={styles.mark} aria-hidden="true">
        {' '}
        *
      </span>
      <VisuallyHidden>, обязательно</VisuallyHidden>
    </>
  );
}
