import { useEffect } from 'react';

/** Заголовок вкладки: «Тело – Ritmo». */
export function PageTitle({ text }: { text: string }) {
  useEffect(() => {
    document.title = `${text} – Ritmo`;
  }, [text]);
  return null;
}
