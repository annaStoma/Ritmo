/** Вставляет текст вместо выделенного или в конец, если курсора в поле не было. */
export function insertText(
  text: string,
  added: string,
  start: number | null | undefined,
  end: number | null | undefined,
): { text: string; cursor: number } {
  const from = start ?? text.length;
  const to = end ?? from;
  return { text: text.slice(0, from) + added + text.slice(to), cursor: from + added.length };
}
