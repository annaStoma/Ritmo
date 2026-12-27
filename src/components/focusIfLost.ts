/**
 * Возвращает фокус на страницу, если элемент с фокусом исчез или выключился.
 * Иначе с клавиатуры пришлось бы начинать с самого верха.
 */
export function focusIfLost(getTarget: () => HTMLElement | null | undefined): void {
  // После отрисовки: до неё исчезнувшая кнопка ещё на месте
  setTimeout(() => {
    const active = document.activeElement;
    if (active && active !== document.body && !active.matches(':disabled')) return;
    getTarget()?.focus({ preventScroll: true });
  });
}

export const getMain = () => document.querySelector('main');
